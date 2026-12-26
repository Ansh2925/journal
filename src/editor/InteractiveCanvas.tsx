import { SkImage, Transforms3d } from '@shopify/react-native-skia';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Platform,
  PointerEvent,
  StyleSheet,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  runOnJS,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import {
  LiveTextBoxOverride,
  RemoteLiveStroke,
  SkiaPageCanvas,
} from '@/canvas/SkiaPageCanvas';
import { hitTestPageObjects } from '@/canvas/skiaHelpers';
import { OBJECT_SIZE_LIMITS } from '@/document/constants';
import {
  Dimensions,
  DrawingPoint,
  DrawingToolType,
  EraserMode,
  JournalPage,
  PageObject,
  PageObjectType,
  Position,
} from '@/document/types';
import { pointsToSmoothSvgPath } from '@/drawing/strokeSmoothing';
import { ElementLockInfo, ElementLocksMap } from '@/services/elementLockService';
import { TextInteractionState } from '@/store/useEditorStore';
import { ElementLockIndicators } from './ElementLockOverlays';
import { InlineTextEditor, InlineTextEditorHandle } from './InlineTextEditor';
import { SelectionOverlay } from './SelectionOverlay';

interface HitBox {
  id: string;
  objectType: PageObjectType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  layerOrder: number;
  locked: boolean;
  lockedByOther: boolean;
}

interface InteractiveCanvasProps {
  page: JournalPage;
  width: number;
  height: number;
  imagesByAssetId: Record<string, SkImage>;
  selectedObjectId: string | null;
  editingTextObjectId: string | null;
  textInteractionState: TextInteractionState;
  inlineEditorRef?: React.RefObject<InlineTextEditorHandle | null>;
  isDrawingMode: boolean;
  drawTool?: DrawingToolType;
  isEraserActive?: boolean;
  eraserMode?: EraserMode;
  drawColor: string;
  drawStrokeWidth: number;
  remoteLiveStrokes?: RemoteLiveStroke[];
  gesturesEnabled: boolean;
  readOnly?: boolean;
  isLockingEnabled?: boolean;
  elementLocks?: ElementLocksMap;
  currentUserId?: string;
  heldLockElementId?: string | null;
  cancelDragSignal?: { elementId: string; seq: number } | null;
  canModifyObject?: (object: PageObject) => boolean;
  canDeleteObject?: (object: PageObject) => boolean;
  onSelectObject: (objectId: string | null) => void;
  onBeginDragObject?: (objectId: string) => void;
  onLockedElementTap?: (object: PageObject, lock: ElementLockInfo) => void;
  onDoubleTapObject: (object: PageObject) => void;
  onStartEditingText: (object: PageObject) => void;
  onChangeInlineText: (objectId: string, text: string) => void;
  onFinishEditingText: () => void;
  onCommitTransform: (
    objectId: string,
    transform: { position: Position; dimensions: Dimensions; rotation: number }
  ) => void;
  onDeleteObject: (objectId: string) => void;
  onToggleLockObject: (objectId: string) => void;
  onStrokeStart?: (strokeId: string, point: DrawingPoint) => void;
  onStrokeProgress?: (strokeId: string, points: DrawingPoint[]) => void;
  onCompleteStroke: (points: DrawingPoint[], strokeId?: string) => void;
  onEraseStart?: (logicalX: number, logicalY: number) => void;
  onEraseMove?: (logicalX: number, logicalY: number) => void;
  onEraseEnd?: () => void;
  onPointerDrawingActiveChange?: (active: boolean) => void;
}

const EDGE_MARGIN_LOGICAL = 24;

export function InteractiveCanvas({
  page,
  width,
  height,
  imagesByAssetId,
  selectedObjectId,
  editingTextObjectId,
  textInteractionState,
  inlineEditorRef,
  isDrawingMode,
  drawTool = 'ballpoint',
  isEraserActive = false,
  eraserMode: _eraserMode = 'stroke',
  drawColor,
  drawStrokeWidth,
  remoteLiveStrokes,
  gesturesEnabled,
  readOnly = false,
  isLockingEnabled = false,
  elementLocks,
  currentUserId = '',
  heldLockElementId = null,
  cancelDragSignal = null,
  canModifyObject,
  canDeleteObject,
  onSelectObject,
  onBeginDragObject,
  onLockedElementTap,
  onDoubleTapObject,
  onStartEditingText,
  onChangeInlineText,
  onFinishEditingText,
  onCommitTransform,
  onDeleteObject,
  onToggleLockObject,
  onStrokeStart,
  onStrokeProgress,
  onCompleteStroke,
  onEraseStart,
  onEraseMove,
  onEraseEnd,
  onPointerDrawingActiveChange,
}: InteractiveCanvasProps) {
  const scale = Math.min(
    width / page.dimensions.width,
    height / page.dimensions.height
  );

  const selectedObject = useMemo(
    () => page.objects.find((o) => o.id === selectedObjectId) ?? null,
    [page.objects, selectedObjectId]
  );

  const editingTextObject = useMemo(() => {
    if (!editingTextObjectId) return null;
    const found = page.objects.find(
      (o) => o.id === editingTextObjectId && o.objectType === 'text'
    );
    return found && found.objectType === 'text' ? found : null;
  }, [editingTextObjectId, page.objects]);

  const [liveTextBoxOverride, setLiveTextBoxOverride] =
    useState<LiveTextBoxOverride | null>(null);

  // Live UI-thread transform shared values for the active element
  const liveX = useSharedValue(selectedObject?.position.x ?? 0);
  const liveY = useSharedValue(selectedObject?.position.y ?? 0);
  const liveW = useSharedValue(selectedObject?.dimensions.width ?? 100);
  const liveH = useSharedValue(selectedObject?.dimensions.height ?? 100);
  const liveRotation = useSharedValue(selectedObject?.rotation ?? 0);
  const baseW = useSharedValue(selectedObject?.dimensions.width ?? 100);
  const baseH = useSharedValue(selectedObject?.dimensions.height ?? 100);
  const isTextSelectedSV = useSharedValue(
    selectedObject?.objectType === 'text'
  );

  // UI-thread hit-test cache & interaction state
  const hitBoxes = useSharedValue<HitBox[]>([]);
  const selectedIdSV = useSharedValue<string | null>(selectedObjectId);
  const isInteracting = useSharedValue(false);
  const draggingId = useSharedValue<string | null>(null);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startW = useSharedValue(100);
  const startH = useSharedValue(100);
  const startRot = useSharedValue(0);
  const activeMinScale = useSharedValue(0.2);
  const activeMaxScale = useSharedValue(4);
  const lastTapId = useSharedValue<string | null>(null);
  const lastTapTime = useSharedValue(0);

  // Drawing stroke UI-thread state & requestAnimationFrame input buffer
  const liveStrokeSvgPath = useSharedValue('');
  const activeInputSourceRef = useRef<'pointer' | 'responder' | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeIdRef = useRef<string | null>(null);
  const pointerPointsRef = useRef<DrawingPoint[]>([]);
  const rafHandleRef = useRef<number | null>(null);
  const latestErasePointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (rafHandleRef.current !== null) {
        cancelAnimationFrame(rafHandleRef.current);
        rafHandleRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    selectedIdSV.set(selectedObjectId);
    isTextSelectedSV.set(selectedObject?.objectType === 'text');
  }, [isTextSelectedSV, selectedIdSV, selectedObject?.objectType, selectedObjectId]);

  useEffect(() => {
    const now = Date.now();
    const sortedDesc = [...page.objects]
      .filter(
        (obj) =>
          obj.opacity > 0.01 &&
          obj.dimensions.width > 0 &&
          obj.dimensions.height > 0
      )
      .sort((a, b) => b.layerOrder - a.layerOrder)
      .map((obj) => {
        const lock = isLockingEnabled ? elementLocks?.[obj.id] : undefined;
        const lockedByOther = Boolean(
          lock && lock.userId !== currentUserId && lock.expiresAt > now
        );
        return {
          id: obj.id,
          objectType: obj.objectType,
          x: obj.position.x,
          y: obj.position.y,
          width: obj.dimensions.width,
          height: obj.dimensions.height,
          rotation: obj.rotation,
          layerOrder: obj.layerOrder,
          lockedByOther,
          locked: Boolean(
            readOnly ||
              lockedByOther ||
              obj.locked ||
              (canModifyObject ? !canModifyObject(obj) : false)
          ),
        };
      });
    hitBoxes.set(sortedDesc);
  }, [
    canModifyObject,
    currentUserId,
    elementLocks,
    hitBoxes,
    isLockingEnabled,
    page.objects,
    readOnly,
  ]);

  useEffect(() => {
    if (!cancelDragSignal) return;
    draggingId.set(null);
    isInteracting.set(false);
    const obj = page.objects.find((o) => o.id === cancelDragSignal.elementId);
    if (obj) {
      liveX.set(obj.position.x);
      liveY.set(obj.position.y);
      liveW.set(obj.dimensions.width);
      liveH.set(obj.dimensions.height);
      liveRotation.set(obj.rotation);
      baseW.set(obj.dimensions.width);
      baseH.set(obj.dimensions.height);
    }
  }, [
    baseH,
    baseW,
    cancelDragSignal,
    draggingId,
    isInteracting,
    liveH,
    liveRotation,
    liveW,
    liveX,
    liveY,
    page.objects,
  ]);

  useEffect(() => {
    if (selectedObject && !isInteracting.get()) {
      liveX.set(selectedObject.position.x);
      liveY.set(selectedObject.position.y);
      liveW.set(selectedObject.dimensions.width);
      liveH.set(selectedObject.dimensions.height);
      liveRotation.set(selectedObject.rotation);
      baseW.set(selectedObject.dimensions.width);
      baseH.set(selectedObject.dimensions.height);
    }
  }, [
    baseH,
    baseW,
    isInteracting,
    liveH,
    liveRotation,
    liveW,
    liveX,
    liveY,
    selectedObject,
  ]);

  const activeLiveTransform = useDerivedValue<Transforms3d>(() => {
    // Text boxes re-wrap and re-fit glyphs directly instead of stretching via scaleX/scaleY
    const sx = isTextSelectedSV.get()
      ? 1
      : liveW.get() / Math.max(1, baseW.get());
    const sy = isTextSelectedSV.get()
      ? 1
      : liveH.get() / Math.max(1, baseH.get());
    return [
      { translateX: liveX.get() * scale },
      { translateY: liveY.get() * scale },
      { rotate: liveRotation.get() },
      { scaleX: sx },
      { scaleY: sy },
    ];
  }, [scale]);

  const handleLiveTextResize = useCallback(
    (x: number, y: number, w: number, h: number, rotation: number) => {
      if (!selectedObjectId) return;
      setLiveTextBoxOverride({
        id: selectedObjectId,
        x,
        y,
        width: w,
        height: h,
        rotation,
      });
    },
    [selectedObjectId]
  );

  const getActiveOtherLock = useCallback(
    (objectId: string): ElementLockInfo | null => {
      if (!isLockingEnabled || !elementLocks) return null;
      const lock = elementLocks[objectId];
      if (!lock || lock.userId === currentUserId || lock.expiresAt <= Date.now()) {
        return null;
      }
      return lock;
    },
    [currentUserId, elementLocks, isLockingEnabled]
  );

  const handleLockedTapById = useCallback(
    (objectId: string) => {
      const hit = page.objects.find((o) => o.id === objectId);
      const lock = getActiveOtherLock(objectId);
      if (hit && lock) {
        onLockedElementTap?.(hit, lock);
      }
    },
    [getActiveOtherLock, onLockedElementTap, page.objects]
  );

  const handleBeginDrag = useCallback(
    (objectId: string) => {
      if (onBeginDragObject) {
        onBeginDragObject(objectId);
      } else {
        onSelectObject(objectId);
      }
    },
    [onBeginDragObject, onSelectObject]
  );

  const handleTapAt = useCallback(
    (screenX: number, screenY: number) => {
      if (readOnly) {
        onSelectObject(null);
        return;
      }
      const logicalX = screenX / scale;
      const logicalY = screenY / scale;
      const hit = hitTestPageObjects(page.objects, logicalX, logicalY, 20);
      const otherLock = hit ? getActiveOtherLock(hit.id) : null;
      if (hit && otherLock) {
        lastTapId.set(null);
        if (textInteractionState === 'editing' && editingTextObjectId) {
          onFinishEditingText();
        }
        onLockedElementTap?.(hit, otherLock);
        return;
      }

      const isEffectivelyLocked = (obj: PageObject) =>
        Boolean(obj.locked || (canModifyObject ? !canModifyObject(obj) : false));

      // Stage 3/4: While actively editing a text box
      if (textInteractionState === 'editing' && editingTextObjectId) {
        if (!hit) {
          // Tapping empty canvas exits editing while preserving text box selection
          onFinishEditingText();
          return;
        }
        if (hit.id !== editingTextObjectId) {
          // Tapping another element exits editing and selects that element
          onFinishEditingText();
          onSelectObject(hit.id);
        }
        // Tapping inside the active text box stays in editing mode (handled by TextInput)
        return;
      }

      if (!hit) {
        lastTapId.set(null);
        onSelectObject(null);
        return;
      }

      const now = Date.now();
      const wasAlreadySelected = selectedObjectId === hit.id;
      const isDoubleTap =
        lastTapId.get() === hit.id && now - lastTapTime.get() < 260;

      // Two-stage text box interaction:
      // Stage 1: tap unselected text box -> select (do not open keyboard)
      // Stage 2: tap already-selected unlocked text box -> enter editing mode
      if (hit.objectType === 'text' && !isEffectivelyLocked(hit)) {
        if (wasAlreadySelected) {
          lastTapId.set(null);
          onStartEditingText(hit);
          return;
        }
        lastTapId.set(hit.id);
        lastTapTime.set(now);
        onSelectObject(hit.id);
        return;
      }

      const isStickyOrBanner =
        !isEffectivelyLocked(hit) &&
        (hit.objectType === 'sticky_note' ||
          (hit.objectType === 'decorative' &&
            hit.content.variant === 'ribbon_banner'));

      if (isDoubleTap && isStickyOrBanner) {
        lastTapId.set(null);
        onSelectObject(hit.id);
        onDoubleTapObject(hit);
        return;
      }

      if (wasAlreadySelected) {
        lastTapId.set(null);
        onSelectObject(null);
        return;
      }

      lastTapId.set(hit.id);
      lastTapTime.set(now);
      onSelectObject(hit.id);
    },
    [
      canModifyObject,
      editingTextObjectId,
      getActiveOtherLock,
      lastTapId,
      lastTapTime,
      onDoubleTapObject,
      onFinishEditingText,
      onLockedElementTap,
      onSelectObject,
      onStartEditingText,
      page.objects,
      readOnly,
      scale,
      selectedObjectId,
      textInteractionState,
    ]
  );

  const commitActiveTransform = useCallback(
    (x: number, y: number, w: number, h: number, rotation: number) => {
      setLiveTextBoxOverride(null);
      if (!selectedObjectId) return;
      onCommitTransform(selectedObjectId, {
        position: { x, y },
        dimensions: { width: w, height: h },
        rotation,
      });
    },
    [onCommitTransform, selectedObjectId]
  );

  const commitDraggedObjectTransform = useCallback(
    (id: string, x: number, y: number, w: number, h: number, rotation: number) => {
      setLiveTextBoxOverride(null);
      onCommitTransform(id, {
        position: { x, y },
        dimensions: { width: w, height: h },
        rotation,
      });
    },
    [onCommitTransform]
  );

  const isEditing = textInteractionState === 'editing' && Boolean(editingTextObjectId);

  const singleTap = Gesture.Tap()
    .enabled(gesturesEnabled && !isDrawingMode)
    .maxDuration(250)
    .onEnd((e, success) => {
      if (success) {
        runOnJS(handleTapAt)(e.x, e.y);
      }
    });

  // One-finger drag: disabled while inline text input is open so cursor & text selection work natively
  const dragObjectGesture = Gesture.Pan()
    .enabled(gesturesEnabled && !isDrawingMode && !isEditing)
    .minPointers(1)
    .maxPointers(1)
    .minDistance(4)
    .onStart((e) => {
      const logicalX = e.x / scale;
      const logicalY = e.y / scale;
      const boxes = hitBoxes.get();
      const currentSelectedId = selectedIdSV.get();
      let target: HitBox | null = null;

      if (currentSelectedId) {
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          if (b.id !== currentSelectedId) continue;
          const dx = logicalX - b.x;
          const dy = logicalY - b.y;
          const cos = Math.cos(-b.rotation);
          const sin = Math.sin(-b.rotation);
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          if (Math.abs(lx) <= b.width / 2 + 22 && Math.abs(ly) <= b.height / 2 + 22) {
            target = b;
          }
          break;
        }
      }

      if (!target) {
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          const dx = logicalX - b.x;
          const dy = logicalY - b.y;
          const cos = Math.cos(-b.rotation);
          const sin = Math.sin(-b.rotation);
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          if (Math.abs(lx) <= b.width / 2 + 22 && Math.abs(ly) <= b.height / 2 + 22) {
            target = b;
            break;
          }
        }
      }

      if (!target) {
        draggingId.set(null);
        return;
      }

      if (target.lockedByOther) {
        draggingId.set(null);
        runOnJS(handleLockedTapById)(target.id);
        return;
      }

      if (target.locked) {
        draggingId.set(null);
        if (currentSelectedId !== target.id) {
          runOnJS(onSelectObject)(target.id);
        }
        return;
      }

      isInteracting.set(true);
      draggingId.set(target.id);
      isTextSelectedSV.set(target.objectType === 'text');
      startX.set(target.x);
      startY.set(target.y);
      liveX.set(target.x);
      liveY.set(target.y);
      liveW.set(target.width);
      liveH.set(target.height);
      liveRotation.set(target.rotation);
      baseW.set(target.width);
      baseH.set(target.height);
      if (currentSelectedId !== target.id) {
        runOnJS(handleBeginDrag)(target.id);
      }
    })
    .onUpdate((e) => {
      if (!draggingId.get() || e.numberOfPointers !== 1) return;
      const nextX = Math.max(
        EDGE_MARGIN_LOGICAL,
        Math.min(
          page.dimensions.width - EDGE_MARGIN_LOGICAL,
          startX.get() + e.translationX / scale
        )
      );
      const nextY = Math.max(
        EDGE_MARGIN_LOGICAL,
        Math.min(
          page.dimensions.height - EDGE_MARGIN_LOGICAL,
          startY.get() + e.translationY / scale
        )
      );
      liveX.set(nextX);
      liveY.set(nextY);
    })
    .onEnd(() => {
      const id = draggingId.get();
      if (!id) return;
      draggingId.set(null);
      runOnJS(commitDraggedObjectTransform)(
        id,
        liveX.get(),
        liveY.get(),
        liveW.get(),
        liveH.get(),
        liveRotation.get()
      );
    })
    .onFinalize(() => {
      draggingId.set(null);
      isInteracting.set(false);
    });

  // Two-finger pinch-to-resize preserving center, proportions, and per-type min/max bounds
  const pinchGesture = Gesture.Pinch()
    .enabled(
      gesturesEnabled &&
      !isDrawingMode &&
      !isEditing &&
      Boolean(selectedObjectId) &&
      !selectedObject?.locked
    )
    .onStart(() => {
      isInteracting.set(true);
      const sw = liveW.get();
      const sh = liveH.get();
      startW.set(sw);
      startH.set(sh);

      const type = selectedObject?.objectType ?? 'sticker';
      const limit = OBJECT_SIZE_LIMITS[type];
      activeMinScale.set(
        Math.max(limit.minWidth / Math.max(1, sw), limit.minHeight / Math.max(1, sh))
      );
      activeMaxScale.set(
        Math.min(limit.maxWidth / Math.max(1, sw), limit.maxHeight / Math.max(1, sh))
      );
    })
    .onUpdate((e) => {
      const clampedScale = Math.max(
        activeMinScale.get(),
        Math.min(activeMaxScale.get(), e.scale)
      );
      const nw = startW.get() * clampedScale;
      const nh = startH.get() * clampedScale;
      liveW.set(nw);
      liveH.set(nh);
      if (isTextSelectedSV.get()) {
        runOnJS(handleLiveTextResize)(
          liveX.get(),
          liveY.get(),
          nw,
          nh,
          liveRotation.get()
        );
      }
    })
    .onEnd(() => {
      runOnJS(commitActiveTransform)(
        liveX.get(),
        liveY.get(),
        liveW.get(),
        liveH.get(),
        liveRotation.get()
      );
    })
    .onFinalize(() => {
      isInteracting.set(false);
    });

  // Two-finger rotation preserving element center
  const twoFingerRotateGesture = Gesture.Rotation()
    .enabled(
      gesturesEnabled &&
      !isDrawingMode &&
      !isEditing &&
      Boolean(selectedObjectId) &&
      !selectedObject?.locked
    )
    .onStart(() => {
      isInteracting.set(true);
      startRot.set(liveRotation.get());
    })
    .onUpdate((e) => {
      liveRotation.set(startRot.get() + e.rotation);
    })
    .onEnd(() => {
      runOnJS(commitActiveTransform)(
        liveX.get(),
        liveY.get(),
        liveW.get(),
        liveH.get(),
        liveRotation.get()
      );
    })
    .onFinalize(() => {
      isInteracting.set(false);
    });

  // Unified logical coordinate + pressure normalization for Pointer Events & Touch Responder
  const toLogicalPoint = useCallback(
    (rawX: number, rawY: number, rawPressure?: number): DrawingPoint => {
      const safeScale = Math.max(0.01, scale);
      const lx = Math.max(0, Math.min(page.dimensions.width, rawX / safeScale));
      const ly = Math.max(0, Math.min(page.dimensions.height, rawY / safeScale));
      const pressure =
        typeof rawPressure === 'number' && rawPressure > 0 ? rawPressure : 0.5;
      return {
        x: lx,
        y: ly,
        pressure: Math.max(0.05, Math.min(1, pressure)),
      };
    },
    [page.dimensions.height, page.dimensions.width, scale]
  );

  const extractLogicalPoint = useCallback(
    (e: PointerEvent): DrawingPoint => {
      const ne = e.nativeEvent as unknown as {
        offsetX?: number;
        offsetY?: number;
        locationX?: number;
        locationY?: number;
        pressure?: number;
      };
      const px =
        typeof ne.offsetX === 'number' && !Number.isNaN(ne.offsetX)
          ? ne.offsetX
          : ne.locationX ?? 0;
      const py =
        typeof ne.offsetY === 'number' && !Number.isNaN(ne.offsetY)
          ? ne.offsetY
          : ne.locationY ?? 0;
      return toLogicalPoint(px, py, ne.pressure);
    },
    [toLogicalPoint]
  );

  const flushStrokeFrame = useCallback(() => {
    rafHandleRef.current = null;
    if (isEraserActive) {
      const erasePt = latestErasePointRef.current;
      if (erasePt && onEraseMove) {
        onEraseMove(erasePt.x, erasePt.y);
      }
      return;
    }

    const pts = pointerPointsRef.current;
    if (pts.length === 0) return;
    liveStrokeSvgPath.set(pointsToSmoothSvgPath(pts, scale, scale));
    if (activeStrokeIdRef.current && onStrokeProgress) {
      onStrokeProgress(activeStrokeIdRef.current, pts);
    }
  }, [isEraserActive, liveStrokeSvgPath, onEraseMove, onStrokeProgress, scale]);

  const scheduleFrameFlush = useCallback(() => {
    if (rafHandleRef.current !== null) return;
    rafHandleRef.current = requestAnimationFrame(flushStrokeFrame);
  }, [flushStrokeFrame]);

  const beginInputStroke = useCallback(
    (source: 'pointer' | 'responder', inputId: number, pt: DrawingPoint) => {
      if (!isDrawingMode || !gesturesEnabled) return;
      if (activePointerIdRef.current !== null) return;

      activeInputSourceRef.current = source;
      activePointerIdRef.current = inputId;
      onPointerDrawingActiveChange?.(true);

      if (isEraserActive) {
        latestErasePointRef.current = { x: pt.x, y: pt.y };
        onEraseStart?.(pt.x, pt.y);
        return;
      }

      const strokeId = `stroke_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      activeStrokeIdRef.current = strokeId;
      pointerPointsRef.current = [pt];
      liveStrokeSvgPath.set(pointsToSmoothSvgPath([pt], scale, scale));
      onStrokeStart?.(strokeId, pt);
    },
    [
      gesturesEnabled,
      isDrawingMode,
      isEraserActive,
      liveStrokeSvgPath,
      onEraseStart,
      onPointerDrawingActiveChange,
      onStrokeStart,
      scale,
    ]
  );

  const moveInputStroke = useCallback(
    (source: 'pointer' | 'responder', inputId: number, pt: DrawingPoint) => {
      if (!isDrawingMode || !gesturesEnabled) return;
      if (
        activeInputSourceRef.current !== source ||
        activePointerIdRef.current !== inputId
      ) {
        return;
      }

      if (isEraserActive) {
        latestErasePointRef.current = { x: pt.x, y: pt.y };
        scheduleFrameFlush();
        return;
      }

      const pts = pointerPointsRef.current;
      const last = pts[pts.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.8) {
        return;
      }
      pts.push(pt);
      scheduleFrameFlush();
    },
    [gesturesEnabled, isDrawingMode, isEraserActive, scheduleFrameFlush]
  );

  const endInputStroke = useCallback(
    (
      source: 'pointer' | 'responder',
      inputId: number,
      isCancelled: boolean
    ) => {
      if (
        activeInputSourceRef.current !== source ||
        activePointerIdRef.current !== inputId
      ) {
        return;
      }

      if (rafHandleRef.current !== null) {
        cancelAnimationFrame(rafHandleRef.current);
        rafHandleRef.current = null;
      }

      activeInputSourceRef.current = null;
      activePointerIdRef.current = null;
      onPointerDrawingActiveChange?.(false);

      if (isEraserActive) {
        latestErasePointRef.current = null;
        onEraseEnd?.();
        return;
      }

      const pts = pointerPointsRef.current;
      const strokeId = activeStrokeIdRef.current ?? undefined;
      pointerPointsRef.current = [];
      activeStrokeIdRef.current = null;
      liveStrokeSvgPath.set('');

      if (isCancelled || pts.length === 0) return;

      const finalPts =
        pts.length === 1
          ? [pts[0], { ...pts[0], x: pts[0].x + 0.6, y: pts[0].y + 0.6 }]
          : pts;
      onCompleteStroke(finalPts, strokeId);
    },
    [
      isEraserActive,
      liveStrokeSvgPath,
      onCompleteStroke,
      onEraseEnd,
      onPointerDrawingActiveChange,
    ]
  );

  // W3C Pointer Events (Web & Pointer-enabled hosts: mouse, touch, stylus)
  const handlePointerDown = useCallback(
    (e: PointerEvent) => {
      beginInputStroke(
        'pointer',
        e.nativeEvent.pointerId ?? 1,
        extractLogicalPoint(e)
      );
    },
    [beginInputStroke, extractLogicalPoint]
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      moveInputStroke(
        'pointer',
        e.nativeEvent.pointerId ?? 1,
        extractLogicalPoint(e)
      );
    },
    [extractLogicalPoint, moveInputStroke]
  );

  const finishOrCancelPointer = useCallback(
    (e: PointerEvent, isCancelled: boolean) => {
      endInputStroke('pointer', e.nativeEvent.pointerId ?? 1, isCancelled);
    },
    [endInputStroke]
  );

  // React Native Touch Responder (Android & iOS single-finger drawing; yields to 2-finger zoom/pan)
  const blockScrollResponder = useCallback(
    (e: GestureResponderEvent) => {
      if (!isDrawingMode || !gesturesEnabled) return false;
      const touches = e.nativeEvent.touches;
      return !Array.isArray(touches) || touches.length <= 1;
    },
    [gesturesEnabled, isDrawingMode]
  );

  const handleResponderGrant = useCallback(
    (e: GestureResponderEvent) => {
      const ne = e.nativeEvent;
      if (Array.isArray(ne.touches) && ne.touches.length >= 2) {
        if (activeInputSourceRef.current === 'responder' && activePointerIdRef.current !== null) {
          endInputStroke('responder', activePointerIdRef.current, true);
        }
        return;
      }
      const touchId = typeof ne.identifier === 'number' ? ne.identifier : 1;
      beginInputStroke(
        'responder',
        touchId,
        toLogicalPoint(ne.locationX, ne.locationY, ne.force)
      );
    },
    [beginInputStroke, endInputStroke, toLogicalPoint]
  );

  const handleResponderMove = useCallback(
    (e: GestureResponderEvent) => {
      const ne = e.nativeEvent;
      if (Array.isArray(ne.touches) && ne.touches.length >= 2) {
        if (activeInputSourceRef.current === 'responder' && activePointerIdRef.current !== null) {
          endInputStroke('responder', activePointerIdRef.current, true);
        }
        return;
      }
      const activeId = activePointerIdRef.current;
      const tracked =
        activeId !== null && Array.isArray(ne.touches) && ne.touches.length > 0
          ? ne.touches.find((t) => t.identifier === activeId) ?? ne
          : ne;
      const touchId =
        typeof tracked.identifier === 'number' ? tracked.identifier : 1;
      moveInputStroke(
        'responder',
        touchId,
        toLogicalPoint(tracked.locationX, tracked.locationY, tracked.force)
      );
    },
    [endInputStroke, moveInputStroke, toLogicalPoint]
  );

  const finishOrCancelResponder = useCallback(
    (e: GestureResponderEvent, isCancelled: boolean) => {
      const ne = e.nativeEvent;
      const activeId = activePointerIdRef.current;
      const tracked =
        activeId !== null &&
          Array.isArray(ne.changedTouches) &&
          ne.changedTouches.length > 0
          ? ne.changedTouches.find((t) => t.identifier === activeId) ?? ne
          : ne;
      const touchId =
        typeof tracked.identifier === 'number' ? tracked.identifier : 1;
      endInputStroke('responder', touchId, isCancelled);
    },
    [endInputStroke]
  );

  const composedGesture = Gesture.Race(
    Gesture.Simultaneous(pinchGesture, twoFingerRotateGesture),
    Gesture.Exclusive(dragObjectGesture, singleTap)
  );

  return (
    <View style={[styles.wrapper, { width, height }]}>
      <GestureDetector gesture={composedGesture}>
        <View style={{ width, height }}>
          <SkiaPageCanvas
            page={page}
            width={width}
            height={height}
            imagesByAssetId={imagesByAssetId}
            selectedObjectId={isDrawingMode ? null : selectedObjectId}
            editingTextObjectId={editingTextObjectId}
            liveTextBoxOverride={liveTextBoxOverride}
            activeLiveTransform={selectedObject ? activeLiveTransform : undefined}
            liveStrokeSvgPath={isDrawingMode && !isEraserActive ? liveStrokeSvgPath : undefined}
            liveStrokeColor={drawColor}
            liveStrokeWidth={drawStrokeWidth}
            liveStrokeTool={drawTool}
            remoteLiveStrokes={remoteLiveStrokes}
          />
        </View>
      </GestureDetector>

      {isDrawingMode && gesturesEnabled && !readOnly ? (
        <View
          pointerEvents="box-only"
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'web'
              ? ({ touchAction: 'none', userSelect: 'none', cursor: 'crosshair' } as object)
              : null,
          ]}
          onStartShouldSetResponder={blockScrollResponder}
          onMoveShouldSetResponder={blockScrollResponder}
          onResponderTerminationRequest={() => false}
          onResponderGrant={handleResponderGrant}
          onResponderMove={handleResponderMove}
          onResponderRelease={(e) => finishOrCancelResponder(e, false)}
          onResponderTerminate={(e) => finishOrCancelResponder(e, true)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishOrCancelPointer(e, false)}
          onPointerCancel={(e) => finishOrCancelPointer(e, true)}
        />
      ) : null}

      {isLockingEnabled && elementLocks ? (
        <ElementLockIndicators
          objects={page.objects}
          scale={scale}
          elementLocks={elementLocks}
          currentUserId={currentUserId}
          heldElementId={heldLockElementId}
        />
      ) : null}

      {isEditing && editingTextObject && !readOnly ? (
        <InlineTextEditor
          ref={inlineEditorRef}
          object={editingTextObject}
          scale={scale}
          liveX={liveX}
          liveY={liveY}
          liveW={liveW}
          liveH={liveH}
          liveRotation={liveRotation}
          onChangeText={(nextText) =>
            onChangeInlineText(editingTextObject.id, nextText)
          }
          onSubmitDone={onFinishEditingText}
        />
      ) : null}

      <SelectionOverlay
        visible={!readOnly && !isDrawingMode && Boolean(selectedObject)}
        locked={Boolean(
          readOnly ||
            selectedObject?.locked ||
            (selectedObject && canModifyObject ? !canModifyObject(selectedObject) : false)
        )}
        isEditingText={isEditing}
        textInteractionState={textInteractionState}
        scale={scale}
        pageWidth={page.dimensions.width}
        pageHeight={page.dimensions.height}
        objectType={selectedObject?.objectType ?? null}
        liveX={liveX}
        liveY={liveY}
        liveW={liveW}
        liveH={liveH}
        liveRotation={liveRotation}
        isInteracting={isInteracting}
        onLiveTextResize={handleLiveTextResize}
        onCommitTransform={commitActiveTransform}
        onExitEditingText={onFinishEditingText}
        onDelete={() => {
          if (!selectedObjectId || !selectedObject) return;
          if (canDeleteObject && !canDeleteObject(selectedObject)) return;
          onDeleteObject(selectedObjectId);
        }}
        onToggleLock={() => {
          if (!selectedObjectId || !selectedObject) return;
          if (canModifyObject && !canModifyObject(selectedObject)) return;
          onToggleLockObject(selectedObjectId);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
});
