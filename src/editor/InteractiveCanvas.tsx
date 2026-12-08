import { SkImage, Transforms3d } from '@shopify/react-native-skia';
import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  runOnJS,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import { SkiaPageCanvas } from '@/canvas/SkiaPageCanvas';
import { hitTestPageObjects } from '@/canvas/skiaHelpers';
import { OBJECT_SIZE_LIMITS } from '@/document/constants';
import {
  Dimensions,
  DrawingPoint,
  JournalPage,
  PageObject,
  PageObjectType,
  Position,
} from '@/document/types';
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
}

interface InteractiveCanvasProps {
  page: JournalPage;
  width: number;
  height: number;
  imagesByAssetId: Record<string, SkImage>;
  selectedObjectId: string | null;
  isDrawingMode: boolean;
  drawColor: string;
  drawStrokeWidth: number;
  gesturesEnabled: boolean;
  onSelectObject: (objectId: string | null) => void;
  onDoubleTapObject: (object: PageObject) => void;
  onCommitTransform: (
    objectId: string,
    transform: { position: Position; dimensions: Dimensions; rotation: number }
  ) => void;
  onCompleteStroke: (points: DrawingPoint[]) => void;
}

const EDGE_MARGIN_LOGICAL = 24;

export function InteractiveCanvas({
  page,
  width,
  height,
  imagesByAssetId,
  selectedObjectId,
  isDrawingMode,
  drawColor,
  drawStrokeWidth,
  gesturesEnabled,
  onSelectObject,
  onDoubleTapObject,
  onCommitTransform,
  onCompleteStroke,
}: InteractiveCanvasProps) {
  const scale = Math.min(
    width / page.dimensions.width,
    height / page.dimensions.height
  );

  const selectedObject = useMemo(
    () => page.objects.find((o) => o.id === selectedObjectId) ?? null,
    [page.objects, selectedObjectId]
  );

  // Live UI-thread transform shared values for the active element
  const liveX = useSharedValue(selectedObject?.position.x ?? 0);
  const liveY = useSharedValue(selectedObject?.position.y ?? 0);
  const liveW = useSharedValue(selectedObject?.dimensions.width ?? 100);
  const liveH = useSharedValue(selectedObject?.dimensions.height ?? 100);
  const liveRotation = useSharedValue(selectedObject?.rotation ?? 0);
  const baseW = useSharedValue(selectedObject?.dimensions.width ?? 100);
  const baseH = useSharedValue(selectedObject?.dimensions.height ?? 100);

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

  // Drawing stroke UI-thread state
  const liveStrokeSvgPath = useSharedValue('');
  const activeStrokePoints = useSharedValue<DrawingPoint[]>([]);

  useEffect(() => {
    selectedIdSV.set(selectedObjectId);
  }, [selectedIdSV, selectedObjectId]);

  useEffect(() => {
    const sortedDesc = [...page.objects]
      .filter(
        (obj) =>
          obj.opacity > 0.01 &&
          obj.dimensions.width > 0 &&
          obj.dimensions.height > 0
      )
      .sort((a, b) => b.layerOrder - a.layerOrder)
      .map((obj) => ({
        id: obj.id,
        objectType: obj.objectType,
        x: obj.position.x,
        y: obj.position.y,
        width: obj.dimensions.width,
        height: obj.dimensions.height,
        rotation: obj.rotation,
        layerOrder: obj.layerOrder,
        locked: Boolean(obj.locked),
      }));
    hitBoxes.set(sortedDesc);
  }, [hitBoxes, page.objects]);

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
    const sx = liveW.get() / Math.max(1, baseW.get());
    const sy = liveH.get() / Math.max(1, baseH.get());
    return [
      { translateX: liveX.get() * scale },
      { translateY: liveY.get() * scale },
      { rotate: liveRotation.get() },
      { scaleX: sx },
      { scaleY: sy },
    ];
  }, [scale]);

  const handleTapAt = useCallback(
    (screenX: number, screenY: number) => {
      const logicalX = screenX / scale;
      const logicalY = screenY / scale;
      const hit = hitTestPageObjects(page.objects, logicalX, logicalY, 20);
      if (!hit) {
        lastTapId.set(null);
        onSelectObject(null);
        return;
      }

      const now = Date.now();
      const isDoubleTap =
        lastTapId.get() === hit.id && now - lastTapTime.get() < 350;

      lastTapId.set(hit.id);
      lastTapTime.set(now);
      onSelectObject(hit.id);

      if (isDoubleTap) {
        lastTapId.set(null);
        onDoubleTapObject(hit);
      }
    },
    [lastTapId, lastTapTime, onDoubleTapObject, onSelectObject, page.objects, scale]
  );

  const commitActiveTransform = useCallback(
    (x: number, y: number, w: number, h: number, rotation: number) => {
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
      onCommitTransform(id, {
        position: { x, y },
        dimensions: { width: w, height: h },
        rotation,
      });
    },
    [onCommitTransform]
  );

  const singleTap = Gesture.Tap()
    .enabled(gesturesEnabled && !isDrawingMode)
    .maxDuration(250)
    .onEnd((e, success) => {
      if (success) {
        runOnJS(handleTapAt)(e.x, e.y);
      }
    });

  // One-finger drag: preserves initial finger-to-element offset & prefers current selection
  const dragObjectGesture = Gesture.Pan()
    .enabled(gesturesEnabled && !isDrawingMode)
    .minPointers(1)
    .maxPointers(1)
    .minDistance(4)
    .onStart((e) => {
      const logicalX = e.x / scale;
      const logicalY = e.y / scale;
      const boxes = hitBoxes.get();
      const currentSelectedId = selectedIdSV.get();
      let target: HitBox | null = null;

      // Prefer dragging the already-selected element if touch starts inside its bounds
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

      // Otherwise hit-test topmost overlapping element at touch position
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

      if (target.locked) {
        draggingId.set(null);
        if (currentSelectedId !== target.id) {
          runOnJS(onSelectObject)(target.id);
        }
        return;
      }

      isInteracting.set(true);
      draggingId.set(target.id);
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
        runOnJS(onSelectObject)(target.id);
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
      liveW.set(startW.get() * clampedScale);
      liveH.set(startH.get() * clampedScale);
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

  // Freehand drawing gesture when Draw mode is active
  const drawPanGesture = Gesture.Pan()
    .enabled(gesturesEnabled && isDrawingMode)
    .minDistance(0)
    .maxPointers(1)
    .onBegin((e) => {
      const lx = Math.max(0, Math.min(page.dimensions.width, e.x / scale));
      const ly = Math.max(0, Math.min(page.dimensions.height, e.y / scale));
      activeStrokePoints.set([{ x: lx, y: ly }]);
      liveStrokeSvgPath.set(`M ${e.x.toFixed(1)} ${e.y.toFixed(1)}`);
    })
    .onUpdate((e) => {
      const lx = Math.max(0, Math.min(page.dimensions.width, e.x / scale));
      const ly = Math.max(0, Math.min(page.dimensions.height, e.y / scale));
      const pts = activeStrokePoints.get();
      const last = pts[pts.length - 1];
      if (last) {
        const dist = Math.hypot(lx - last.x, ly - last.y);
        if (dist < 3) return;
      }
      activeStrokePoints.set([...pts, { x: lx, y: ly }]);
      liveStrokeSvgPath.set(
        `${liveStrokeSvgPath.get()} L ${e.x.toFixed(1)} ${e.y.toFixed(1)}`
      );
    })
    .onEnd(() => {
      const pts = activeStrokePoints.get();
      activeStrokePoints.set([]);
      liveStrokeSvgPath.set('');
      if (pts.length >= 2) {
        runOnJS(onCompleteStroke)(pts);
      }
    });

  const composedGesture = isDrawingMode
    ? drawPanGesture
    : Gesture.Race(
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
            activeLiveTransform={selectedObject ? activeLiveTransform : undefined}
            liveStrokeSvgPath={isDrawingMode ? liveStrokeSvgPath : undefined}
            liveStrokeColor={drawColor}
            liveStrokeWidth={drawStrokeWidth}
          />
        </View>
      </GestureDetector>

      <SelectionOverlay
        visible={!isDrawingMode && Boolean(selectedObject)}
        locked={Boolean(selectedObject?.locked)}
        scale={scale}
        objectType={selectedObject?.objectType ?? null}
        liveX={liveX}
        liveY={liveY}
        liveW={liveW}
        liveH={liveH}
        liveRotation={liveRotation}
        isInteracting={isInteracting}
        onCommitTransform={commitActiveTransform}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
});
