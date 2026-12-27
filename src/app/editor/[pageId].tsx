import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, {
  ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { preloadJournalAssets, useSkiaImageMap } from '@/canvas/useSkiaImageMap';
import { RemoteLiveStroke } from '@/canvas/SkiaPageCanvas';
import {
  INK_COLOR_PALETTE,
  LOGICAL_PAGE_DIMENSIONS,
  PAPER_BACKGROUNDS,
  STICKY_NOTE_COLORS,
  TEXT_FONT_OPTIONS,
} from '@/document/constants';
import { DECORATIVE_PRESETS } from '@/document/decoratives';
import {
  createDecorativeObject,
  createPhotoObject,
  createStickerObject,
  createStickyNoteObject,
  createTextObject,
} from '@/document/factories';
import { findOverlappingObjects } from '@/document/layers';
import { PAGE_TEMPLATES } from '@/document/templates';
import {
  DrawingPoint,
  DrawingToolType,
  EraserMode,
  LocalAsset,
  PageObject,
  PhotoFrameStyle,
  TextFontCategory,
  TextFontId,
  TextObjectContent,
} from '@/document/types';
import {
  emitDrawingCollabEvent,
  subscribeDrawingCollabEvents,
} from '@/drawing/collaboration';
import {
  applyEraserStep,
  clearAllUserDrawings,
  commitCompletedStroke,
} from '@/drawing/drawingPersistence';
import { pointsToSmoothSvgPath } from '@/drawing/strokeSmoothing';
import {
  DRAWING_COLOR_PRESETS,
  getDrawingToolConfig,
  STROKE_THICKNESS_PRESETS,
} from '@/drawing/tools';
import { ContextualObjectBar } from '@/editor/ContextualObjectBar';
import { ElementLockToast } from '@/editor/ElementLockOverlays';
import { DrawingToolbar } from '@/editor/drawing/DrawingToolbar';
import { InlineTextEditorHandle } from '@/editor/InlineTextEditor';
import { InteractiveCanvas } from '@/editor/InteractiveCanvas';
import { LayerPanel } from '@/editor/LayerPanel';
import { StickerBrowser } from '@/editor/StickerBrowser';
import { TextFormattingToolbar } from '@/editor/TextFormattingToolbar';
import {
  DEFAULT_TEXT_FONT_ID,
  FONT_CATEGORY_OPTIONS,
  resolveNativeFontStyleProps,
  useAppFonts,
} from '@/fonts/fontRegistry';
import { useElementLocks } from '@/hooks/useElementLocks';
import { useJournalEditorSync } from '@/hooks/useJournalEditorSync';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import {
  acquireElementLockRemote,
  releaseElementLockRemote,
} from '@/services/elementLockService';
import { subscribeCollaborationRealtime } from '@/services/realtimeService';
import { buildPhotoStoragePath } from '@/storage/assetManager';
import { useAuthStore } from '@/store/useAuthStore';
import { useEditorStore } from '@/store/useEditorStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

export default function JournalPageEditorScreen() {
  const { pageId } = useLocalSearchParams<{ pageId: string }>();
  const fontsReady = useAppFonts();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const activePage = useEditorStore((state) => state.activePage);
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const editingTextObjectId = useEditorStore(
    (state) => state.editingTextObjectId
  );
  const textInteractionState = useEditorStore(
    (state) => state.textInteractionState
  );
  const past = useEditorStore((state) => state.past);
  const future = useEditorStore((state) => state.future);
  const isLoading = useEditorStore((state) => state.isLoading);
  const isDirty = useEditorStore((state) => state.isDirty);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const hasRecoveredDraft = useEditorStore((state) => state.hasRecoveredDraft);
  const activeToolSheet = useEditorStore((state) => state.activeToolSheet);

  const openPage = useEditorStore((state) => state.openPage);
  const selectObject = useEditorStore((state) => state.selectObject);
  const startEditingText = useEditorStore((state) => state.startEditingText);
  const finishEditingText = useEditorStore((state) => state.finishEditingText);
  const setActiveToolSheet = useEditorStore((state) => state.setActiveToolSheet);
  const dismissRecoveryNotice = useEditorStore(
    (state) => state.dismissRecoveryNotice
  );
  const updateBackground = useEditorStore((state) => state.updateBackground);
  const addObject = useEditorStore((state) => state.addObject);
  const updateObject = useEditorStore((state) => state.updateObject);
  const commitHistoryCheckpoint = useEditorStore(
    (state) => state.commitHistoryCheckpoint
  );
  const updateObjectSilent = useEditorStore(
    (state) => state.updateObjectSilent
  );
  const updateObjectTransform = useEditorStore(
    (state) => state.updateObjectTransform
  );
  const duplicateObject = useEditorStore((state) => state.duplicateObject);
  const deleteElementAndSync = useEditorStore(
    (state) => state.deleteElementAndSync
  );
  const bringForward = useEditorStore((state) => state.bringForward);
  const sendBackward = useEditorStore((state) => state.sendBackward);
  const bringToFront = useEditorStore((state) => state.bringToFront);
  const sendToBack = useEditorStore((state) => state.sendToBack);
  const reorderObjects = useEditorStore((state) => state.reorderObjects);
  const toggleLockObject = useEditorStore((state) => state.toggleLockObject);
  const renameObject = useEditorStore((state) => state.renameObject);
  const cycleOverlappingSelection = useEditorStore(
    (state) => state.cycleOverlappingSelection
  );
  const applyTemplate = useEditorStore((state) => state.applyTemplate);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const commitSave = useEditorStore((state) => state.commitSave);
  const flushDraft = useEditorStore((state) => state.flushDraft);
  const closeEditor = useEditorStore((state) => state.closeEditor);
  const syncObjectImmediately = useEditorStore(
    (state) => state.syncObjectImmediately
  );
  const discardPendingElementSync = useEditorStore(
    (state) => state.discardPendingElementSync
  );

  const authUser = useAuthStore((state) => state.user);
  const assets = useLibraryStore((state) => state.assets);
  const pagesByJournal = useLibraryStore((state) => state.pagesByJournal);
  const userProfile = useLibraryStore((state) => state.userProfile);
  const journals = useLibraryStore((state) => state.journals);
  const loadAssets = useLibraryStore((state) => state.loadAssets);
  const importPhotoAsset = useLibraryStore((state) => state.importPhotoAsset);
  const loadJournalPages = useLibraryStore((state) => state.loadJournalPages);

  // Drawing & zoom state
  const refreshJournal = useLibraryStore((state) => state.refreshJournal);
  const currentUserId = userProfile.id || 'local-user';
  const parentJournal = useMemo(
    () =>
      activePage
        ? journals.find((journal) => journal.id === activePage.journalId)
        : undefined,
    [activePage, journals]
  );
  const isJournalOwnerRole =
    !parentJournal ||
    !parentJournal.isSharedWithMe ||
    parentJournal.ownerId === currentUserId ||
    parentJournal.currentUserRole === 'owner';
  const isViewerRole = Boolean(
    parentJournal &&
      !isJournalOwnerRole &&
      (parentJournal.currentUserRole === 'viewer' ||
        parentJournal.permissions?.canEdit === false)
  );
  const canEditOthers =
    isJournalOwnerRole ||
    Boolean(parentJournal?.currentUserPermissions?.canEditOthers);
  const canDeleteOthers =
    isJournalOwnerRole ||
    Boolean(parentJournal?.currentUserPermissions?.canDeleteOthers);
  const allowEditOtherUsersDrawings = canEditOthers;

  const getObjectCreatorId = useCallback((obj: PageObject): string | undefined => {
    if (obj.creatorId) return obj.creatorId;
    if (obj.objectType === 'drawing') return obj.content.userId;
    if (obj.objectType === 'sticker') return obj.content.creatorId;
    return undefined;
  }, []);

  const canModifyObject = useCallback(
    (obj: PageObject): boolean => {
      if (isViewerRole) return false;
      if (isJournalOwnerRole) return true;
      const creatorId = getObjectCreatorId(obj);
      return !creatorId || creatorId === currentUserId || canEditOthers;
    },
    [canEditOthers, currentUserId, getObjectCreatorId, isJournalOwnerRole, isViewerRole]
  );

  const canDeleteObject = useCallback(
    (obj: PageObject): boolean => {
      if (isViewerRole) return false;
      if (isJournalOwnerRole) return true;
      const creatorId = getObjectCreatorId(obj);
      return !creatorId || creatorId === currentUserId || canDeleteOthers;
    },
    [canDeleteOthers, currentUserId, getObjectCreatorId, isJournalOwnerRole, isViewerRole]
  );

  const addOwnedObject = useCallback(
    (obj: PageObject) => {
      if (isViewerRole) return;
      addObject({ ...obj, creatorId: currentUserId });
    },
    [addObject, currentUserId, isViewerRole]
  );

  useJournalEditorSync(pageId, currentUserId);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [cancelDragSignal, setCancelDragSignal] = useState<{
    elementId: string;
    seq: number;
  } | null>(null);
  const cancelDragSeqRef = useRef(0);
  const selectionSeqRef = useRef(0);

  const handleLockLost = useCallback(
    (lostElementId: string) => {
      if (useEditorStore.getState().editingTextObjectId === lostElementId) {
        finishEditingText({ preserveSelection: false });
        Keyboard.dismiss();
      }
      if (useEditorStore.getState().selectedObjectId === lostElementId) {
        selectObject(null);
      }
      discardPendingElementSync(lostElementId);
      setCancelDragSignal({
        elementId: lostElementId,
        seq: ++cancelDragSeqRef.current,
      });
    },
    [discardPendingElementSync, finishEditingText, selectObject]
  );

  const {
    isLockingEnabled,
    elementLocks,
    heldElementId,
    lockWarning,
    dismissWarning,
    getLockByOther,
    isLockedByMe,
    notifyLockedByOther,
    acquireLock,
    clearLocalHeldLock,
    releaseLock,
    releaseAllLocks,
  } = useElementLocks({
    journalId: activePage?.journalId,
    pageId,
    journal: parentJournal,
    currentUserId,
    currentUserName: authUser?.fullName || userProfile.displayName,
    currentUserAvatarUrl: authUser?.avatarUri || userProfile.avatarUri,
    onLockLost: handleLockLost,
  });

  useEffect(() => {
    if (!heldElementId || !activePage) return;
    if (!activePage.objects.some((o) => o.id === heldElementId)) {
      clearLocalHeldLock(heldElementId);
    }
  }, [activePage, clearLocalHeldLock, heldElementId]);

  const lockedByOtherIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, lock] of Object.entries(elementLocks)) {
      if (lock.userId !== currentUserId) {
        set.add(id);
      }
    }
    return set;
  }, [currentUserId, elementLocks]);

  const addOwnedObjectAndLock = useCallback(
    (obj: PageObject, options?: { startEditing?: boolean }) => {
      if (isViewerRole) return;
      addOwnedObject(obj);
      if (options?.startEditing) {
        startEditingText(obj.id);
      }
      if (isLockingEnabled) {
        void acquireLock(obj.id, {
          ensureElementSynced: () => syncObjectImmediately(obj.id),
        });
      }
    },
    [
      acquireLock,
      addOwnedObject,
      isLockingEnabled,
      isViewerRole,
      startEditingText,
      syncObjectImmediately,
    ]
  );

  const handleSelectObjectWithLock = useCallback(
    async (objectId: string | null) => {
      const seq = ++selectionSeqRef.current;
      if (!objectId) {
        selectObject(null);
        await releaseLock();
        return;
      }

      const otherLock = getLockByOther(objectId);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }

      if (!isLockingEnabled) {
        selectObject(objectId);
        return;
      }

      const outcome = await acquireLock(objectId);
      if (selectionSeqRef.current !== seq) return;
      if (outcome.acquired) {
        selectObject(objectId);
      }
    },
    [acquireLock, getLockByOther, isLockingEnabled, notifyLockedByOther, releaseLock, selectObject]
  );

  const handleBeginDragObject = useCallback(
    (objectId: string) => {
      const seq = ++selectionSeqRef.current;
      const otherLock = getLockByOther(objectId);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        setCancelDragSignal({
          elementId: objectId,
          seq: ++cancelDragSeqRef.current,
        });
        return;
      }

      selectObject(objectId);
      if (!isLockingEnabled) return;

      void acquireLock(objectId).then((outcome) => {
        if (!outcome.acquired) {
          setCancelDragSignal({
            elementId: objectId,
            seq: ++cancelDragSeqRef.current,
          });
          if (useEditorStore.getState().selectedObjectId === objectId) {
            selectObject(null);
          }
        } else if (selectionSeqRef.current !== seq) {
          // A newer selection replaced this drag target while acquire was in flight
          const latestSelected = useEditorStore.getState().selectedObjectId;
          if (!latestSelected) {
            void releaseLock(objectId);
          }
        }
      });
    },
    [acquireLock, getLockByOther, isLockingEnabled, notifyLockedByOther, releaseLock, selectObject]
  );

  const handleCommitTransformWithLock = useCallback(
    async (
      id: string,
      transform: { position: { x: number; y: number }; dimensions: { width: number; height: number }; rotation: number }
    ) => {
      const currentPage = useEditorStore.getState().activePage;
      const obj = currentPage?.objects.find((o) => o.id === id);
      if (!obj || !canModifyObject(obj)) return;

      const otherLock = getLockByOther(id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        setCancelDragSignal({
          elementId: id,
          seq: ++cancelDragSeqRef.current,
        });
        if (useEditorStore.getState().selectedObjectId === id) {
          selectObject(null);
        }
        return;
      }

      if (isLockingEnabled && !isLockedByMe(id)) {
        const outcome = await acquireLock(id);
        if (!outcome.acquired) {
          setCancelDragSignal({
            elementId: id,
            seq: ++cancelDragSeqRef.current,
          });
          if (useEditorStore.getState().selectedObjectId === id) {
            selectObject(null);
          }
          return;
        }
      }

      updateObjectTransform(id, transform);
    },
    [
      acquireLock,
      canModifyObject,
      getLockByOther,
      isLockedByMe,
      isLockingEnabled,
      notifyLockedByOther,
      selectObject,
      updateObjectTransform,
    ]
  );

  // Sync membership/role changes live and kick removed members gracefully
  useEffect(() => {
    const jId = activePage?.journalId;
    if (!jId) return;
    return subscribeCollaborationRealtime({
      userId: currentUserId,
      journalId: jId,
      onMembershipChange: () => {
        void refreshJournal(jId).then((refreshed) => {
          if (!refreshed) {
            Alert.alert('Access Changed', 'You no longer have access to this journal.');
            router.replace('/');
          } else if (refreshed.currentUserRole === 'viewer' || refreshed.permissions?.canEdit === false) {
            finishEditingText({ preserveSelection: false });
            selectObject(null);
            void releaseAllLocks();
            setIsDrawingMode(false);
          }
        });
      },
    });
  }, [activePage?.journalId, currentUserId, finishEditingText, refreshJournal, releaseAllLocks, selectObject]);
  const [drawTool, setDrawTool] = useState<DrawingToolType>('ballpoint');
  const [isEraserActive, setIsEraserActive] = useState(false);
  const [eraserMode, setEraserMode] = useState<EraserMode>('stroke');
  const [drawColor, setDrawColor] = useState<string>(
    DRAWING_COLOR_PRESETS[0].hex
  );
  const [customColors, setCustomColors] = useState<string[]>([]);
  const [drawStrokeWidth, setDrawStrokeWidth] = useState<number>(
    STROKE_THICKNESS_PRESETS[1].width
  );
  const eraserCheckpointRef = useRef(false);
  const [remoteStrokeRecords, setRemoteStrokeRecords] = useState<
    Record<
      string,
      {
        strokeId: string;
        tool: DrawingToolType;
        color: string;
        strokeWidth: number;
        opacity: number;
        points: DrawingPoint[];
      }
    >
  >({});

  // Inline text editing + keyboard-aware toolbar tracking
  const rootRef = useRef<ComponentRef<typeof View> | null>(null);
  const inlineEditorRef = useRef<InlineTextEditorHandle | null>(null);
  const [toolbarHeight, setToolbarHeight] = useState(58);
  const [baseRootHeight, setBaseRootHeight] = useState(windowHeight);
  const [stageBounds, setStageBounds] = useState({
    y: 64,
    width: windowWidth,
    height: 480,
  });
  const canvasShiftY = useSharedValue(0);

  const handleKeyboardDidHide = useCallback(() => {
    const state = useEditorStore.getState();
    if (state.textInteractionState === 'editing' || state.editingTextObjectId) {
      // Closing the keyboard exits editing while preserving text & selection.
      state.finishEditingText({ preserveSelection: true });
    }
  }, []);

  const {
    isKeyboardOpen,
    keyboardTopY,
    keyboardOffsetSV,
    reconcileLayout,
  } = useKeyboardInset(rootRef, {
    onKeyboardHide: handleKeyboardDidHide,
  });

  // Two-finger page viewport zoom (0.55x - 3.0x) & simultaneous vertical/horizontal pan
  const canvasWidthSV = useSharedValue(320);
  const canvasHeightSV = useSharedValue(450);
  const stageWidthSV = useSharedValue(windowWidth);
  const stageHeightSV = useSharedValue(480);
  const savedPageScale = useSharedValue(1);
  const livePageScale = useSharedValue(1);
  const pinchStartScale = useSharedValue(1);
  const savedPageTx = useSharedValue(0);
  const savedPageTy = useSharedValue(0);
  const pinchOffsetX = useSharedValue(0);
  const pinchOffsetY = useSharedValue(0);
  const panOffsetX = useSharedValue(0);
  const panOffsetY = useSharedValue(0);
  const startFocalX = useSharedValue(0);
  const startFocalY = useSharedValue(0);

  // Sticky Note / Banner composer modal state
  const [textModalOpen, setTextModalOpen] = useState(false);
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [composerMode, setComposerMode] = useState<'sticky_note' | 'banner'>(
    'sticky_note'
  );
  const [draftText, setDraftText] = useState('');
  const [draftFontId, setDraftFontId] = useState<TextFontId>(DEFAULT_TEXT_FONT_ID);
  const [draftFontCategory, setDraftFontCategory] = useState<'all' | TextFontCategory>('all');
  const [draftColor, setDraftColor] = useState(INK_COLOR_PALETTE[0]);
  const [draftNoteColor, setDraftNoteColor] = useState(STICKY_NOTE_COLORS[0]);

  useEffect(() => {
    if (!pageId) return;
    savedPageScale.set(1);
    livePageScale.set(1);
    savedPageTx.set(0);
    savedPageTy.set(0);
    pinchOffsetX.set(0);
    pinchOffsetY.set(0);
    panOffsetX.set(0);
    panOffsetY.set(0);
    void openPage(pageId);
    void loadAssets();
  }, [
    livePageScale,
    loadAssets,
    openPage,
    pageId,
    panOffsetX,
    panOffsetY,
    pinchOffsetX,
    pinchOffsetY,
    savedPageScale,
    savedPageTx,
    savedPageTy,
  ]);

  // Listen to collaborative drawing events for progressive remote stroke rendering
  useEffect(() => {
    if (!pageId) return;
    const unsubscribe = subscribeDrawingCollabEvents((event) => {
      if (event.pageId !== pageId || event.userId === currentUserId) return;
      if (event.type === 'drawing_started') {
        setRemoteStrokeRecords((prev) => ({
          ...prev,
          [event.strokeId]: {
            strokeId: event.strokeId,
            tool: event.tool,
            color: event.color,
            strokeWidth: event.strokeWidth,
            opacity: event.opacity,
            points: [event.point],
          },
        }));
      } else if (event.type === 'drawing_updated') {
        setRemoteStrokeRecords((prev) => {
          const existing = prev[event.strokeId];
          if (!existing) return prev;
          return {
            ...prev,
            [event.strokeId]: { ...existing, points: event.points },
          };
        });
      } else if (event.type === 'drawing_completed') {
        setRemoteStrokeRecords((prev) => {
          if (!prev[event.strokeId]) return prev;
          const next = { ...prev };
          delete next[event.strokeId];
          return next;
        });
      }
    });
    return unsubscribe;
  }, [currentUserId, pageId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        void flushDraft();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [flushDraft]);

  const assetsById = useMemo(() => {
    const map: Record<string, LocalAsset> = {};
    for (const asset of assets) {
      map[asset.id] = asset;
    }
    return map;
  }, [assets]);

  const imagesByAssetId = useSkiaImageMap(activePage, assetsById);

  useEffect(() => {
    if (!activePage) return;
    const siblingPages = pagesByJournal[activePage.journalId] ?? [];
    if (siblingPages.length <= 1) return;
    const currentIndex = siblingPages.findIndex((p) => p.id === activePage.id);
    const adjacentPages = siblingPages.filter((_, idx) => idx !== currentIndex);
    const priorityOffset =
      currentIndex >= 0
        ? adjacentPages.findIndex((p) => {
          const origIdx = siblingPages.findIndex((s) => s.id === p.id);
          return Math.abs(origIdx - currentIndex) === 1;
        })
        : 0;
    return preloadJournalAssets(adjacentPages, assetsById, {
      priorityPageIndex: Math.max(0, priorityOffset),
      maxPages: 4,
    });
  }, [activePage, assetsById, pagesByJournal]);

  const selectedObject = useMemo(() => {
    if (!activePage || !selectedObjectId) return null;
    return activePage.objects.find((obj) => obj.id === selectedObjectId) ?? null;
  }, [activePage, selectedObjectId]);

  const overlappingCount = useMemo(() => {
    if (!activePage || !selectedObjectId) return 0;
    return findOverlappingObjects(activePage.objects, selectedObjectId).length;
  }, [activePage, selectedObjectId]);

  // Fit 1080x1520 page cleanly inside editor stage
  const maxStageWidth = windowWidth - 24;
  const maxStageHeight = Math.max(
    300,
    (baseRootHeight || windowHeight) - 255
  );
  const aspect = LOGICAL_PAGE_DIMENSIONS.width / LOGICAL_PAGE_DIMENSIONS.height;
  let canvasWidth = maxStageWidth;
  let canvasHeight = Math.round(canvasWidth / aspect);
  if (canvasHeight > maxStageHeight) {
    canvasHeight = maxStageHeight;
    canvasWidth = Math.round(canvasHeight * aspect);
  }
  const canvasScale = Math.min(
    canvasWidth / LOGICAL_PAGE_DIMENSIONS.width,
    canvasHeight / LOGICAL_PAGE_DIMENSIONS.height
  );

  useEffect(() => {
    canvasWidthSV.set(canvasWidth);
    canvasHeightSV.set(canvasHeight);
  }, [canvasHeight, canvasHeightSV, canvasWidth, canvasWidthSV]);

  const remoteLiveStrokes: RemoteLiveStroke[] = useMemo(
    () =>
      Object.values(remoteStrokeRecords).map((r) => ({
        strokeId: r.strokeId,
        tool: r.tool,
        color: r.color,
        strokeWidth: r.strokeWidth,
        opacity: r.opacity,
        svgPath: pointsToSmoothSvgPath(r.points, canvasScale, canvasScale),
      })),
    [canvasScale, remoteStrokeRecords]
  );

  // Keep active inline text box cleanly visible above keyboard & formatting bar
  useEffect(() => {
    if (
      !isKeyboardOpen ||
      textInteractionState !== 'editing' ||
      !editingTextObjectId ||
      !activePage
    ) {
      canvasShiftY.set(withTiming(0, { duration: 200 }));
      return;
    }

    const editingObj = activePage.objects.find(
      (o) => o.id === editingTextObjectId
    );
    if (!editingObj) {
      canvasShiftY.set(withTiming(0, { duration: 200 }));
      return;
    }

    const s = savedPageScale.get();
    const ty = savedPageTy.get();
    const canvasCenterYOnScreen = stageBounds.y + stageBounds.height / 2 + ty;
    const boxBottomOnScreen =
      canvasCenterYOnScreen +
      ((editingObj.position.y + editingObj.dimensions.height / 2) * canvasScale -
        canvasHeight / 2) *
      s;
    const boxTopOnScreen =
      canvasCenterYOnScreen +
      ((editingObj.position.y - editingObj.dimensions.height / 2) * canvasScale -
        canvasHeight / 2) *
      s;

    const visibleBottomLimit = keyboardTopY - Math.max(48, toolbarHeight) - 10;
    const overflow = boxBottomOnScreen - visibleBottomLimit;

    if (overflow > 0) {
      const maxUpShift = Math.max(0, boxTopOnScreen - (stageBounds.y + 8));
      const shift = Math.min(overflow + 12, maxUpShift + 80);
      canvasShiftY.set(withTiming(-shift, { duration: 220 }));
    } else {
      canvasShiftY.set(withTiming(0, { duration: 200 }));
    }
  }, [
    activePage,
    canvasHeight,
    canvasScale,
    canvasShiftY,
    editingTextObjectId,
    isKeyboardOpen,
    keyboardTopY,
    savedPageScale,
    savedPageTy,
    stageBounds.height,
    stageBounds.y,
    textInteractionState,
    toolbarHeight,
  ]);

  const bottomSpacerStyle = useAnimatedStyle(() => {
    const offset = keyboardOffsetSV.get();
    return {
      height: offset > 0 ? offset : isKeyboardOpen ? 0 : insets.bottom,
    };
  }, [insets.bottom, isKeyboardOpen]);

  const clampPagePan = useCallback(
    (tx: number, ty: number, scale: number) => {
      'worklet';
      if (scale <= 1.02) {
        return { x: 0, y: 0 };
      }
      const maxX = Math.max(
        40,
        (canvasWidthSV.get() * scale - stageWidthSV.get()) / 2 + 40
      );
      const maxY = Math.max(
        40,
        (canvasHeightSV.get() * scale - stageHeightSV.get()) / 2 + 40
      );
      return {
        x: Math.max(-maxX, Math.min(maxX, tx)),
        y: Math.max(-maxY, Math.min(maxY, ty)),
      };
    },
    [canvasHeightSV, canvasWidthSV, stageHeightSV, stageWidthSV]
  );

  // Page two-finger zoom & pan active only when no element on the page is selected
  const canNavigatePage =
    !textModalOpen &&
    activeToolSheet === 'none' &&
    !editingTextObjectId &&
    !selectedObjectId;

  const pagePinchGesture = Gesture.Pinch()
    .enabled(canNavigatePage)
    .onStart((e) => {
      const s0 = savedPageScale.get();
      pinchStartScale.set(s0);
      startFocalX.set(e.focalX);
      startFocalY.set(e.focalY);
      pinchOffsetX.set(0);
      pinchOffsetY.set(0);
    })
    .onUpdate((e) => {
      const s0 = pinchStartScale.get();
      const nextS = Math.max(0.55, Math.min(3.0, s0 * e.scale));
      livePageScale.set(nextS);
      const ratio = nextS / Math.max(0.01, s0);
      const cx = stageWidthSV.get() / 2;
      const cy = stageHeightSV.get() / 2;
      const anchorX = startFocalX.get() - cx - savedPageTx.get();
      const anchorY = startFocalY.get() - cy - savedPageTy.get();
      pinchOffsetX.set(anchorX * (1 - ratio));
      pinchOffsetY.set(anchorY * (1 - ratio));
    })
    .onEnd(() => {
      const finalS = livePageScale.get();
      savedPageScale.set(finalS);
      const clamped = clampPagePan(
        savedPageTx.get() + pinchOffsetX.get(),
        savedPageTy.get() + pinchOffsetY.get(),
        finalS
      );
      savedPageTx.set(clamped.x);
      savedPageTy.set(clamped.y);
      pinchOffsetX.set(0);
      pinchOffsetY.set(0);
    })
    .onFinalize(() => {
      pinchOffsetX.set(0);
      pinchOffsetY.set(0);
    });

  // Two-finger vertical & horizontal panning when zoomed in
  const pageTwoFingerPanGesture = Gesture.Pan()
    .enabled(canNavigatePage)
    .minPointers(2)
    .maxPointers(2)
    .minDistance(2)
    .onStart(() => {
      panOffsetX.set(0);
      panOffsetY.set(0);
    })
    .onUpdate((e) => {
      panOffsetX.set(e.translationX);
      panOffsetY.set(e.translationY);
    })
    .onEnd(() => {
      const clamped = clampPagePan(
        savedPageTx.get() + panOffsetX.get(),
        savedPageTy.get() + panOffsetY.get(),
        livePageScale.get()
      );
      savedPageTx.set(clamped.x);
      savedPageTy.set(clamped.y);
      panOffsetX.set(0);
      panOffsetY.set(0);
    })
    .onFinalize(() => {
      panOffsetX.set(0);
      panOffsetY.set(0);
    });

  const pageViewportGesture = Gesture.Simultaneous(
    pagePinchGesture,
    pageTwoFingerPanGesture
  );

  const stageAnimatedStyle = useAnimatedStyle(() => {
    const s = livePageScale.get();
    const rawTx = savedPageTx.get() + pinchOffsetX.get() + panOffsetX.get();
    const rawTy = savedPageTy.get() + pinchOffsetY.get() + panOffsetY.get();
    const clamped = clampPagePan(rawTx, rawTy, s);
    return {
      transform: [
        { translateX: clamped.x },
        { translateY: clamped.y + canvasShiftY.get() },
        { scale: s },
      ],
    };
  });

  async function handleBack() {
    finishEditingText({ preserveSelection: true });
    Keyboard.dismiss();
    const journalId = activePage?.journalId;
    await releaseAllLocks();
    await closeEditor();
    if (journalId) {
      await loadJournalPages(journalId);
    }
    router.back();
  }

  async function handleManualSave() {
    finishEditingText({ preserveSelection: true });
    Keyboard.dismiss();
    const saved = await commitSave();
    if (saved) {
      await loadJournalPages(saved.journalId);
    }
  }

  function enterDrawMode() {
    finishEditingText({ preserveSelection: false });
    Keyboard.dismiss();
    selectObject(null);
    void releaseLock();
    setActiveToolSheet('none');
    setIsEraserActive(false);
    if (
      activePage?.background.backgroundId === 'midnight-sky' &&
      drawColor.toUpperCase() === '#1F1F1F'
    ) {
      setDrawColor('#FFFFFF');
    }
    setIsDrawingMode(true);
  }

  function exitDrawMode() {
    setIsDrawingMode(false);
    setIsEraserActive(false);
  }

  const handleStrokeStart = useCallback(
    (strokeId: string, point: DrawingPoint) => {
      if (!activePage) return;
      const cfg = getDrawingToolConfig(drawTool);
      emitDrawingCollabEvent({
        type: 'drawing_started',
        pageId: activePage.id,
        strokeId,
        userId: currentUserId,
        tool: drawTool,
        color: drawColor,
        strokeWidth: drawStrokeWidth,
        opacity: cfg.opacity,
        point,
        timestamp: Date.now(),
      });
    },
    [activePage, currentUserId, drawColor, drawStrokeWidth, drawTool]
  );

  const handleStrokeProgress = useCallback(
    (strokeId: string, points: DrawingPoint[]) => {
      if (!activePage) return;
      emitDrawingCollabEvent({
        type: 'drawing_updated',
        pageId: activePage.id,
        strokeId,
        userId: currentUserId,
        points: [...points],
        timestamp: Date.now(),
      });
    },
    [activePage, currentUserId]
  );

  const handleCompleteStroke = useCallback(
    (points: DrawingPoint[], strokeId?: string) => {
      const currentPage = useEditorStore.getState().activePage;
      if (!currentPage) return;
      commitCompletedStroke({
        pageId: currentPage.id,
        strokeId:
          strokeId ??
          `stroke_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        rawPoints: points,
        tool: drawTool,
        color: drawColor,
        strokeWidth: drawStrokeWidth,
        userId: currentUserId,
        activeDrawingGroupId: null,
      });
    },
    [currentUserId, drawColor, drawStrokeWidth, drawTool]
  );

  const erasedLockedIdsRef = useRef<Set<string>>(new Set());

  const handleEraseAtPoint = useCallback(
    (logicalX: number, logicalY: number) => {
      const currentPage = useEditorStore.getState().activePage;
      if (!currentPage) return;
      const eraseRadius = Math.max(14, drawStrokeWidth * 2.2);
      if (isLockingEnabled) {
        for (const obj of currentPage.objects) {
          if (
            obj.objectType === 'drawing' &&
            !obj.locked &&
            !lockedByOtherIds.has(obj.id) &&
            !erasedLockedIdsRef.current.has(obj.id)
          ) {
            erasedLockedIdsRef.current.add(obj.id);
            void acquireElementLockRemote(currentPage.journalId, obj.id);
          }
        }
      }
      applyEraserStep({
        pageId: currentPage.id,
        logicalX,
        logicalY,
        radius: eraseRadius,
        mode: eraserMode,
        userId: currentUserId,
        allowEditOthers: allowEditOtherUsersDrawings,
        lockedByOtherIds,
        onCheckpointBeforeErase: () => {
          if (!eraserCheckpointRef.current) {
            commitHistoryCheckpoint();
            eraserCheckpointRef.current = true;
          }
        },
      });
    },
    [
      allowEditOtherUsersDrawings,
      commitHistoryCheckpoint,
      currentUserId,
      drawStrokeWidth,
      eraserMode,
      isLockingEnabled,
      lockedByOtherIds,
    ]
  );

  const handleEraseStart = useCallback(
    (logicalX: number, logicalY: number) => {
      eraserCheckpointRef.current = false;
      erasedLockedIdsRef.current.clear();
      handleEraseAtPoint(logicalX, logicalY);
    },
    [handleEraseAtPoint]
  );

  const activeJournalId = activePage?.journalId;
  const handleEraseEnd = useCallback(() => {
    eraserCheckpointRef.current = false;
    if (isLockingEnabled && activeJournalId && erasedLockedIdsRef.current.size > 0) {
      const idsToRelease = Array.from(erasedLockedIdsRef.current);
      erasedLockedIdsRef.current.clear();
      // Persist & sync erased strokes while element locks are still active, then release any remaining locks.
      void commitSave()
        .catch(() => null)
        .finally(() => {
          for (const id of idsToRelease) {
            void releaseElementLockRemote(activeJournalId, id);
          }
        });
    }
  }, [activeJournalId, commitSave, isLockingEnabled]);

  const handleClearDrawings = useCallback(async () => {
    if (!activePage) return;
    if (isLockingEnabled) {
      const targetDrawings = activePage.objects.filter(
        (obj) =>
          obj.objectType === 'drawing' &&
          !obj.locked &&
          !lockedByOtherIds.has(obj.id) &&
          (allowEditOtherUsersDrawings ||
            !obj.content.userId ||
            obj.content.userId === currentUserId)
      );
      await Promise.all(
        targetDrawings.map((obj) =>
          acquireElementLockRemote(activePage.journalId, obj.id).catch(() => null)
        )
      );
    }
    clearAllUserDrawings({
      pageId: activePage.id,
      userId: currentUserId,
      allowEditOthers: allowEditOtherUsersDrawings,
      lockedByOtherIds,
    });
  }, [
    activePage,
    allowEditOtherUsersDrawings,
    currentUserId,
    isLockingEnabled,
    lockedByOtherIds,
  ]);

  const handleDrawingUndo = useCallback(() => {
    undo();
    if (activePage) {
      emitDrawingCollabEvent({
        type: 'drawing_undone',
        pageId: activePage.id,
        userId: currentUserId,
        timestamp: Date.now(),
      });
    }
  }, [activePage, currentUserId, undo]);

  const handleAddCustomColor = useCallback((hex: string) => {
    const clean = hex.toUpperCase();
    setCustomColors((prev) =>
      [clean, ...prev.filter((c) => c !== clean)].slice(0, 8)
    );
  }, []);

  function handleAddNewText() {
    if (!activePage || isViewerRole) return;
    setIsDrawingMode(false);
    setActiveToolSheet('none');
    const created = createTextObject(activePage.objects.length + 1, {
      text: '',
      fontId: 'handwriting',
      fontSize: 38,
      color:
        activePage.background.backgroundId === 'midnight-sky'
          ? '#FBF6EE'
          : INK_COLOR_PALETTE[0],
    });
    addOwnedObjectAndLock(created, { startEditing: true });
  }

  const handleStartEditingText = useCallback(
    async (obj: PageObject) => {
      if (obj.objectType !== 'text' || obj.locked) return;
      const otherLock = getLockByOther(obj.id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }
      if (isLockingEnabled && !isLockedByMe(obj.id)) {
        const outcome = await acquireLock(obj.id);
        if (!outcome.acquired) return;
      }
      startEditingText(obj.id);
    },
    [acquireLock, getLockByOther, isLockedByMe, isLockingEnabled, notifyLockedByOther, startEditingText]
  );

  const handleChangeInlineText = useCallback(
    (objectId: string, nextText: string) => {
      if (isLockingEnabled && !isLockedByMe(objectId)) {
        return;
      }
      updateObjectSilent(objectId, (obj) =>
        obj.objectType === 'text'
          ? { ...obj, content: { ...obj.content, text: nextText } }
          : obj
      );
    },
    [isLockedByMe, isLockingEnabled, updateObjectSilent]
  );

  const handleFinishEditingText = useCallback(() => {
    finishEditingText({ preserveSelection: true });
    Keyboard.dismiss();
  }, [finishEditingText]);

  const handlePreserveTextFocus = useCallback(() => {
    if (textInteractionState !== 'editing') return;
    requestAnimationFrame(() => {
      if (!inlineEditorRef.current?.isFocused()) {
        inlineEditorRef.current?.focus();
      }
    });
  }, [textInteractionState]);

  const handleUpdateSelectedTextContent = useCallback(
    (patch: Partial<TextObjectContent>) => {
      if (!selectedObject || selectedObject.objectType !== 'text') return;
      const otherLock = getLockByOther(selectedObject.id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }
      if (isLockingEnabled && !isLockedByMe(selectedObject.id)) {
        void acquireLock(selectedObject.id).then((outcome) => {
          if (outcome.acquired) {
            updateObject(selectedObject.id, (obj) =>
              obj.objectType === 'text'
                ? { ...obj, content: { ...obj.content, ...patch } }
                : obj
            );
          }
        });
        return;
      }
      updateObject(selectedObject.id, (obj) =>
        obj.objectType === 'text'
          ? { ...obj, content: { ...obj.content, ...patch } }
          : obj
      );
    },
    [acquireLock, getLockByOther, isLockedByMe, isLockingEnabled, notifyLockedByOther, selectedObject, updateObject]
  );

  function openNewStickyNoteModal() {
    finishEditingText({ preserveSelection: false });
    Keyboard.dismiss();
    setComposerMode('sticky_note');
    setEditingObjectId(null);
    setDraftText('');
    setDraftFontId(DEFAULT_TEXT_FONT_ID);
    setDraftFontCategory('all');
    setDraftColor('#4A3B2C');
    setDraftNoteColor(STICKY_NOTE_COLORS[0]);
    setTextModalOpen(true);
  }

  async function openEditForObject(obj: PageObject) {
    if (obj.objectType === 'text') {
      await handleStartEditingText(obj);
      return;
    }
    const otherLock = getLockByOther(obj.id);
    if (otherLock) {
      notifyLockedByOther(otherLock);
      return;
    }
    if (isLockingEnabled && !isLockedByMe(obj.id)) {
      const outcome = await acquireLock(obj.id);
      if (!outcome.acquired) return;
      selectObject(obj.id);
    }

    if (obj.objectType === 'sticky_note') {
      setComposerMode('sticky_note');
      setEditingObjectId(obj.id);
      setDraftText(obj.content.text);
      setDraftFontId(obj.content.fontId);
      setDraftFontCategory('all');
      setDraftColor(obj.content.textColor);
      setDraftNoteColor(obj.content.noteColor);
      setTextModalOpen(true);
    } else if (
      obj.objectType === 'decorative' &&
      obj.content.variant === 'ribbon_banner'
    ) {
      setComposerMode('banner');
      setEditingObjectId(obj.id);
      setDraftText(obj.content.label ?? '');
      setTextModalOpen(true);
    }
  }

  function handleConfirmTextComposer() {
    const trimmed = draftText.trim();
    if (!trimmed || !activePage) {
      setTextModalOpen(false);
      return;
    }

    if (editingObjectId) {
      const otherLock = getLockByOther(editingObjectId);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        setTextModalOpen(false);
        return;
      }
      if (isLockingEnabled && !isLockedByMe(editingObjectId)) {
        setTextModalOpen(false);
        return;
      }
      updateObject(editingObjectId, (obj) => {
        if (obj.objectType === 'sticky_note') {
          return {
            ...obj,
            content: {
              ...obj.content,
              text: trimmed,
              fontId: draftFontId,
              textColor: draftColor,
              noteColor: draftNoteColor,
            },
          };
        }
        if (obj.objectType === 'decorative') {
          return {
            ...obj,
            content: {
              ...obj.content,
              label: trimmed,
            },
          };
        }
        return obj;
      });
    } else if (composerMode === 'sticky_note') {
      addOwnedObjectAndLock(
        createStickyNoteObject(activePage.objects.length + 1, {
          text: trimmed,
          noteColor: draftNoteColor,
          textColor: draftColor,
          fontId: draftFontId,
        })
      );
    }

    setTextModalOpen(false);
  }

  async function handleInsertPhoto() {
    if (!activePage) return;
    finishEditingText({ preserveSelection: true });
    Keyboard.dismiss();
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission Needed',
        'Allow photo access to place photos onto your journal page.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (result.canceled || result.assets.length === 0) return;

    const picked = result.assets[0];
    const localAsset = await importPhotoAsset({
      journalId: activePage.journalId,
      sourceUri: picked.uri,
      width: picked.width || 1000,
      height: picked.height || 1000,
      mimeType: picked.mimeType ?? 'image/jpeg',
    });

    addOwnedObjectAndLock(
      createPhotoObject(
        localAsset.id,
        localAsset.width,
        localAsset.height,
        activePage.objects.length + 1,
        {
          storagePath: buildPhotoStoragePath(
            activePage.journalId,
            localAsset.id,
            localAsset.relativePath
          ),
        }
      )
    );
  }

  function nudgeSelected(dx: number, dy: number) {
    if (!selectedObject || selectedObject.locked) return;
    const otherLock = getLockByOther(selectedObject.id);
    if (otherLock) {
      notifyLockedByOther(otherLock);
      return;
    }
    if (isLockingEnabled && !isLockedByMe(selectedObject.id)) return;
    updateObject(selectedObject.id, (obj) => ({
      ...obj,
      position: {
        x: Math.max(
          60,
          Math.min(LOGICAL_PAGE_DIMENSIONS.width - 60, obj.position.x + dx)
        ),
        y: Math.max(
          60,
          Math.min(LOGICAL_PAGE_DIMENSIONS.height - 60, obj.position.y + dy)
        ),
      },
    }));
  }

  function handleCyclePhotoFrame(nextFrame: PhotoFrameStyle) {
    if (!selectedObject || selectedObject.objectType !== 'photo') return;
    const otherLock = getLockByOther(selectedObject.id);
    if (otherLock) {
      notifyLockedByOther(otherLock);
      return;
    }
    if (isLockingEnabled && !isLockedByMe(selectedObject.id)) return;
    updateObject(selectedObject.id, (obj) =>
      obj.objectType === 'photo'
        ? { ...obj, content: { ...obj.content, frameStyle: nextFrame } }
        : obj
    );
  }

  const handleDeleteObjectWithLock = useCallback(
    async (id: string) => {
      const obj = activePage?.objects.find((o) => o.id === id);
      if (!obj || !canDeleteObject(obj)) return;
      const otherLock = getLockByOther(id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }
      if (isLockingEnabled && !isLockedByMe(id)) {
        const outcome = await acquireLock(id);
        if (!outcome.acquired) return;
      }
      // Keep the server lock active until DELETE FROM elements commits; ON DELETE CASCADE removes the lock atomically.
      const res = await deleteElementAndSync(id);
      if (res.ok) {
        clearLocalHeldLock(id);
      } else {
        Alert.alert(
          'Delete Failed',
          res.error || 'Could not delete this element. Please try again.'
        );
      }
    },
    [
      acquireLock,
      activePage?.objects,
      canDeleteObject,
      clearLocalHeldLock,
      deleteElementAndSync,
      getLockByOther,
      isLockedByMe,
      isLockingEnabled,
      notifyLockedByOther,
    ]
  );

  const handleToggleLockObjectWithCollabLock = useCallback(
    async (id: string) => {
      const obj = activePage?.objects.find((o) => o.id === id);
      if (!obj || !canModifyObject(obj)) return;
      const otherLock = getLockByOther(id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }
      if (isLockingEnabled && !isLockedByMe(id)) {
        const outcome = await acquireLock(id);
        if (!outcome.acquired) return;
      }
      toggleLockObject(id);
    },
    [
      acquireLock,
      activePage?.objects,
      canModifyObject,
      getLockByOther,
      isLockedByMe,
      isLockingEnabled,
      notifyLockedByOther,
      toggleLockObject,
    ]
  );

  const handleRenameObjectWithLock = useCallback(
    async (id: string, name: string) => {
      const obj = activePage?.objects.find((o) => o.id === id);
      if (!obj || !canModifyObject(obj)) return;
      const otherLock = getLockByOther(id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }
      if (isLockingEnabled && !isLockedByMe(id)) {
        const outcome = await acquireLock(id);
        if (!outcome.acquired) return;
      }
      renameObject(id, name);
    },
    [
      acquireLock,
      activePage?.objects,
      canModifyObject,
      getLockByOther,
      isLockedByMe,
      isLockingEnabled,
      notifyLockedByOther,
      renameObject,
    ]
  );

  const handleDuplicateSelectedWithLock = useCallback(async () => {
    if (!selectedObject) return;
    const otherLock = getLockByOther(selectedObject.id);
    if (otherLock) {
      notifyLockedByOther(otherLock);
      return;
    }
    if (isLockingEnabled && !isLockedByMe(selectedObject.id)) {
      const outcome = await acquireLock(selectedObject.id);
      if (!outcome.acquired) return;
    }
    duplicateObject(selectedObject.id);
    const createdId = useEditorStore.getState().selectedObjectId;
    if (createdId && createdId !== selectedObject.id && isLockingEnabled) {
      void acquireLock(createdId, {
        ensureElementSynced: () => syncObjectImmediately(createdId),
      });
    }
  }, [
    acquireLock,
    duplicateObject,
    getLockByOther,
    isLockedByMe,
    isLockingEnabled,
    notifyLockedByOther,
    selectedObject,
    syncObjectImmediately,
  ]);

  const checkReorderConflict = useCallback(
    (idsToCheck: string[]): boolean => {
      if (!isLockingEnabled) return false;
      for (const id of idsToCheck) {
        const otherLock = getLockByOther(id);
        if (otherLock) {
          notifyLockedByOther(otherLock);
          return true;
        }
      }
      return false;
    },
    [getLockByOther, isLockingEnabled, notifyLockedByOther]
  );

  const handleLayerOrderAction = useCallback(
    async (
      id: string,
      kind: 'forward' | 'backward' | 'front' | 'back'
    ) => {
      if (!activePage) return;
      const otherLock = getLockByOther(id);
      if (otherLock) {
        notifyLockedByOther(otherLock);
        return;
      }
      const sorted = [...activePage.objects].sort(
        (a, b) => a.layerOrder - b.layerOrder
      );
      const idx = sorted.findIndex((o) => o.id === id);
      if (idx === -1) return;

      const affectedIds =
        kind === 'forward' && idx < sorted.length - 1
          ? [sorted[idx + 1].id]
          : kind === 'backward' && idx > 0
            ? [sorted[idx - 1].id]
            : kind === 'front'
              ? sorted.slice(idx + 1).map((o) => o.id)
              : kind === 'back'
                ? sorted.slice(0, idx).map((o) => o.id)
                : [];
      if (checkReorderConflict(affectedIds)) return;

      if (isLockingEnabled && !isLockedByMe(id)) {
        const outcome = await acquireLock(id);
        if (!outcome.acquired) return;
      }
      if (kind === 'forward') bringForward(id);
      else if (kind === 'backward') sendBackward(id);
      else if (kind === 'front') bringToFront(id);
      else sendToBack(id);
    },
    [
      acquireLock,
      activePage,
      bringForward,
      bringToFront,
      checkReorderConflict,
      getLockByOther,
      isLockedByMe,
      isLockingEnabled,
      notifyLockedByOther,
      sendBackward,
      sendToBack,
    ]
  );

  const handleReorderObjectsWithLock = useCallback(
    (orderedIdsTopToBottom: string[]) => {
      if (!activePage) return;
      const currentTopToBottom = [...activePage.objects]
        .sort((a, b) => b.layerOrder - a.layerOrder)
        .map((o) => o.id);
      const movedIds = orderedIdsTopToBottom.filter(
        (id, idx) => currentTopToBottom[idx] !== id
      );
      if (checkReorderConflict(movedIds)) return;
      reorderObjects(orderedIdsTopToBottom);
    },
    [activePage, checkReorderConflict, reorderObjects]
  );

  const handleApplyTemplateWithLock = useCallback(
    (templateId: string) => {
      if (!activePage) return;
      if (isLockingEnabled) {
        for (const obj of activePage.objects) {
          const otherLock = getLockByOther(obj.id);
          if (otherLock) {
            notifyLockedByOther(otherLock);
            return;
          }
        }
      }
      void releaseLock();
      applyTemplate(templateId);
    },
    [
      activePage,
      applyTemplate,
      getLockByOther,
      isLockingEnabled,
      notifyLockedByOther,
      releaseLock,
    ]
  );

  if (!fontsReady || isLoading || !activePage) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={DIARY_THEME.accentTerracotta} />
          <Text style={styles.loadingText}>Opening journal page...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const showTextFormattingBar =
    !isViewerRole &&
    selectedObject?.objectType === 'text' &&
    !selectedObject.locked &&
    canModifyObject(selectedObject) &&
    !isDrawingMode;

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top']}
    >
      <View
        ref={rootRef}
        collapsable={false}
        style={styles.rootInner}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (!isKeyboardOpen && h > baseRootHeight - 40) {
            setBaseRootHeight(h);
          }
          reconcileLayout();
        }}
      >
        {/* Minimal floating top chrome */}
        <View style={styles.topBar}>
          <Pressable onPress={() => void handleBack()} style={styles.pillBtn}>
            <Ionicons name="chevron-back" size={20} color={DIARY_THEME.inkPrimary} />
          </Pressable>

          {isViewerRole ? (
            <View style={styles.viewOnlyPill}>
              <Ionicons name="eye-outline" size={14} color={DIARY_THEME.inkSecondary} />
              <Text style={styles.viewOnlyText}>View only</Text>
            </View>
          ) : (
            <View style={styles.historyGroup}>
              <Pressable
                disabled={past.length === 0}
                onPress={undo}
                style={[styles.pillBtn, past.length === 0 && styles.disabledBtn]}
              >
                <Ionicons
                  name="arrow-undo-outline"
                  size={18}
                  color={DIARY_THEME.inkPrimary}
                />
              </Pressable>
              <Pressable
                disabled={future.length === 0}
                onPress={redo}
                style={[styles.pillBtn, future.length === 0 && styles.disabledBtn]}
              >
                <Ionicons
                  name="arrow-redo-outline"
                  size={18}
                  color={DIARY_THEME.inkPrimary}
                />
              </Pressable>
              <Pressable
                onPress={() =>
                  setActiveToolSheet(
                    activeToolSheet === 'layers' ? 'none' : 'layers'
                  )
                }
                style={styles.layersTopBtn}
              >
                <Ionicons
                  name="layers-outline"
                  size={16}
                  color={DIARY_THEME.inkPrimary}
                />
                <Text style={styles.layersTopText}>{activePage.objects.length}</Text>
              </Pressable>
            </View>
          )}

          {isViewerRole ? (
            <View style={{ width: 38 }} />
          ) : (
            <Pressable
              onPress={() => void handleManualSave()}
              style={[
                styles.savePill,
                !isDirty && saveStatus === 'saved' && styles.savedPill,
              ]}
            >
              <Text
                style={[
                  styles.savePillText,
                  !isDirty && saveStatus === 'saved' && styles.savedPillText,
                ]}
              >
                {saveStatus === 'saving'
                  ? 'Saving...'
                  : isDirty
                    ? 'Save'
                    : 'Saved'}
              </Text>
            </Pressable>
          )}
        </View>

        {hasRecoveredDraft ? (
          <View style={styles.recoveryBanner}>
            <Text style={styles.recoveryText}>
              Unsaved edits recovered from local storage.
            </Text>
            <Pressable onPress={dismissRecoveryNotice}>
              <Text style={styles.recoveryDismiss}>Dismiss</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Freeform Skia canvas stage with outside-touch deselection + 2-finger zoom & pan */}
        <GestureDetector gesture={pageViewportGesture}>
          <View
            collapsable={false}
            style={styles.stage}
            onLayout={(e) => {
              const { y, width, height } = e.nativeEvent.layout;
              setStageBounds({ y, width, height });
              stageWidthSV.set(width);
              stageHeightSV.set(height);
            }}
          >
            {/* Touching outside the page canvas finishes editing (preserving selection) or clears selection */}
            <Pressable
              accessibilityLabel="Canvas backdrop"
              style={StyleSheet.absoluteFill}
              onPressIn={() => {
                if (textInteractionState === 'editing') {
                  handleFinishEditingText();
                } else if (selectedObjectId) {
                  void handleSelectObjectWithLock(null);
                }
              }}
            />

            <Animated.View style={stageAnimatedStyle}>
              <InteractiveCanvas
                page={activePage}
                width={canvasWidth}
                height={canvasHeight}
                imagesByAssetId={imagesByAssetId}
                selectedObjectId={selectedObjectId}
                editingTextObjectId={editingTextObjectId}
                textInteractionState={textInteractionState}
                inlineEditorRef={inlineEditorRef}
                isDrawingMode={isDrawingMode}
                drawTool={drawTool}
                isEraserActive={isEraserActive}
                eraserMode={eraserMode}
                drawColor={drawColor}
                drawStrokeWidth={drawStrokeWidth}
                remoteLiveStrokes={remoteLiveStrokes}
                gesturesEnabled={!textModalOpen && activeToolSheet === 'none'}
                readOnly={isViewerRole}
                isLockingEnabled={isLockingEnabled}
                elementLocks={elementLocks}
                currentUserId={currentUserId}
                heldLockElementId={heldElementId}
                cancelDragSignal={cancelDragSignal}
                canModifyObject={canModifyObject}
                canDeleteObject={canDeleteObject}
                onSelectObject={(id) => {
                  void handleSelectObjectWithLock(id);
                }}
                onBeginDragObject={handleBeginDragObject}
                onLockedElementTap={(_obj, lock) => {
                  notifyLockedByOther(lock);
                }}
                onDoubleTapObject={(obj) => {
                  if (canModifyObject(obj)) void openEditForObject(obj);
                }}
                onStartEditingText={(obj) => {
                  if (canModifyObject(obj)) void handleStartEditingText(obj);
                }}
                onChangeInlineText={handleChangeInlineText}
                onFinishEditingText={handleFinishEditingText}
                onCommitTransform={(id, transform) => {
                  void handleCommitTransformWithLock(id, transform);
                }}
                onDeleteObject={(id) => {
                  void handleDeleteObjectWithLock(id);
                }}
                onToggleLockObject={(id) => {
                  void handleToggleLockObjectWithCollabLock(id);
                }}
                onStrokeStart={handleStrokeStart}
                onStrokeProgress={handleStrokeProgress}
                onCompleteStroke={handleCompleteStroke}
                onEraseStart={handleEraseStart}
                onEraseMove={handleEraseAtPoint}
                onEraseEnd={handleEraseEnd}
              />
            </Animated.View>

            <ElementLockToast
              warning={lockWarning}
              onDismiss={dismissWarning}
            />
          </View>
        </GestureDetector>

        {/* Contextual toolbar (hidden while keyboard is open or viewer mode) */}
        {!isViewerRole && selectedObject && !isDrawingMode && !isKeyboardOpen ? (
          <ContextualObjectBar
            object={selectedObject}
            overlappingCount={overlappingCount}
            // onEdit={openEditForObject}
            onDuplicate={() => void handleDuplicateSelectedWithLock()}
            onBringForward={() =>
              void handleLayerOrderAction(selectedObject.id, 'forward')
            }
            onSendBackward={() =>
              void handleLayerOrderAction(selectedObject.id, 'backward')
            }
            onBringToFront={() =>
              void handleLayerOrderAction(selectedObject.id, 'front')
            }
            onSendToBack={() =>
              void handleLayerOrderAction(selectedObject.id, 'back')
            }
            // onToggleLock={() => toggleLockObject(selectedObject.id)}
            onCycleOverlap={cycleOverlappingSelection}
            onOpenLayers={() => setActiveToolSheet('layers')}
            onNudge={nudgeSelected}
            onCyclePhotoFrame={handleCyclePhotoFrame}
          />
        ) : null}

        {/* Text formatting toolbar: stays directly above the keyboard when editing, or docked above bottom toolbar otherwise */}
        {showTextFormattingBar ? (
          <View
            style={styles.toolbarSlot}
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              if (h > 0) setToolbarHeight(h);
            }}
          >
            <TextFormattingToolbar
              content={selectedObject.content}
              isKeyboardOpen={isKeyboardOpen}
              isEditingText={textInteractionState === 'editing'}
              onUpdateContent={handleUpdateSelectedTextContent}
              onStartEditing={() => void handleStartEditingText(selectedObject)}
              onDoneEditing={handleFinishEditingText}
              onPreserveFocus={handlePreserveTextFocus}
            />
          </View>
        ) : null}

        {/* Bottom dock OR Drawing toolbar (hidden when keyboard is open or viewer mode) */}
        {!isViewerRole && !isKeyboardOpen ? (
          isDrawingMode ? (
            <DrawingToolbar
              activeTool={drawTool}
              isEraserActive={isEraserActive}
              eraserMode={eraserMode}
              color={drawColor}
              customColors={customColors}
              strokeWidth={drawStrokeWidth}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              hasDrawings={activePage.objects.some((o) => o.objectType === 'drawing')}
              onSelectTool={(tool) => {
                setIsEraserActive(false);
                setDrawTool(tool);
              }}
              onSelectEraser={() => setIsEraserActive(true)}
              onChangeEraserMode={setEraserMode}
              onSelectColor={(hex) => {
                setIsEraserActive(false);
                setDrawColor(hex);
              }}
              onAddCustomColor={handleAddCustomColor}
              onSelectWidth={setDrawStrokeWidth}
              onUndo={handleDrawingUndo}
              onRedo={redo}
              onClearDrawings={handleClearDrawings}
              onDone={exitDrawMode}
            />
          ) : (
            <View style={styles.bottomDock}>
              <Pressable onPress={handleAddNewText} style={styles.dockItem}>
                <Ionicons name="text" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.dockLabel}>Text</Text>
              </Pressable>

              <Pressable onPress={() => void handleInsertPhoto()} style={styles.dockItem}>
                <Ionicons name="image-outline" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.dockLabel}>Photo</Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  setActiveToolSheet(
                    activeToolSheet === 'stickers' ? 'none' : 'stickers'
                  )
                }
                style={styles.dockItem}
              >
                <Ionicons name="happy-outline" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.dockLabel}>Sticker</Text>
              </Pressable>

              <Pressable onPress={openNewStickyNoteModal} style={styles.dockItem}>
                <Ionicons name="document-outline" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.dockLabel}>Note</Text>
              </Pressable>

              <Pressable onPress={enterDrawMode} style={styles.dockItem}>
                <Ionicons name="brush-outline" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.dockLabel}>Draw</Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  setActiveToolSheet(
                    activeToolSheet === 'decorative' ? 'none' : 'decorative'
                  )
                }
                style={styles.dockItem}
              >
                <Ionicons name="ribbon-outline" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.dockLabel}>Decor</Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  setActiveToolSheet(activeToolSheet === 'paper' ? 'none' : 'paper')
                }
                style={styles.dockItem}
              >
                <Ionicons
                  name="color-palette-outline"
                  size={19}
                  color={DIARY_THEME.inkPrimary}
                />
                <Text style={styles.dockLabel}>Paper</Text>
              </Pressable>
            </View>
          )
        ) : null}

        {/* Single source of truth spacer: keyboard overlap when open, system nav bar inset when closed */}
        <Animated.View style={[styles.bottomSpacer, bottomSpacerStyle]} />

        {/* Sticker library picker sheet */}
        <Modal
          visible={activeToolSheet === 'stickers'}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setActiveToolSheet('none')}
        >
          <SafeAreaView style={styles.stickerSheetSafe} edges={['top', 'bottom']}>
            <StickerBrowser
              onClose={() => setActiveToolSheet('none')}
              onSelectSticker={(sticker) => {
                addOwnedObjectAndLock(
                  createStickerObject(sticker.id, activePage.objects.length + 1, {
                    centerX: activePage.dimensions.width / 2,
                    centerY: activePage.dimensions.height / 2,
                    creatorId: currentUserId,
                  })
                );
                setActiveToolSheet('none');
              }}
            />
          </SafeAreaView>
        </Modal>

        {/* Layer management panel */}
        <LayerPanel
          visible={activeToolSheet === 'layers'}
          objects={activePage.objects}
          selectedObjectId={selectedObjectId}
          assetsById={assetsById}
          elementLocks={elementLocks}
          currentUserId={currentUserId}
          onLockedElementTap={(_obj, lock) => notifyLockedByOther(lock)}
          onClose={() => setActiveToolSheet('none')}
          onSelectObject={(id) => {
            void handleSelectObjectWithLock(id);
          }}
          onReorder={handleReorderObjectsWithLock}
          onToggleLock={(id) => {
            void handleToggleLockObjectWithCollabLock(id);
          }}
          onRename={(id, name) => {
            void handleRenameObjectWithLock(id, name);
          }}
          onBringToFront={(id) => {
            void handleLayerOrderAction(id, 'front');
          }}
          onSendToBack={(id) => {
            void handleLayerOrderAction(id, 'back');
          }}
          onDelete={(id) => {
            void handleDeleteObjectWithLock(id);
          }}
        />

        {/* Decorative elements sheet */}
        <Modal
          visible={activeToolSheet === 'decorative'}
          transparent
          animationType="slide"
          onRequestClose={() => setActiveToolSheet('none')}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setActiveToolSheet('none')}
          >
            <Pressable style={styles.sheetCard} onPress={() => { }}>
              <Text style={styles.sheetTitle}>Decorative Scrapbook Elements</Text>
              <View style={styles.decorGrid}>
                {DECORATIVE_PRESETS.map((preset) => (
                  <Pressable
                    key={preset.id}
                    onPress={() => {
                      addOwnedObjectAndLock(
                        createDecorativeObject(
                          activePage.objects.length + 1,
                          preset.id
                        )
                      );
                      setActiveToolSheet('none');
                    }}
                    style={styles.decorCard}
                  >
                    <View
                      style={[
                        styles.decorSwatch,
                        { backgroundColor: preset.primaryColor },
                      ]}
                    />
                    <Text style={styles.decorName}>{preset.name}</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Paper background & template sheet */}
        <Modal
          visible={activeToolSheet === 'paper'}
          transparent
          animationType="slide"
          onRequestClose={() => setActiveToolSheet('none')}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setActiveToolSheet('none')}
          >
            <Pressable style={styles.sheetCard} onPress={() => { }}>
              <Text style={styles.sheetTitle}>Paper Background</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.paperList}>
                  {PAPER_BACKGROUNDS.map((paper) => {
                    const selected =
                      activePage.background.backgroundId === paper.backgroundId;
                    return (
                      <Pressable
                        key={paper.backgroundId}
                        onPress={() => {
                          updateBackground(paper);
                          setActiveToolSheet('none');
                        }}
                        style={[styles.paperItem, selected && styles.paperItemActive]}
                      >
                        <View
                          style={[
                            styles.paperPreview,
                            { backgroundColor: paper.color },
                          ]}
                        />
                        <Text style={styles.paperName}>{paper.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>

              <Text style={[styles.sheetTitle, { marginTop: 18 }]}>
                Apply Starter Template
              </Text>
              <View style={styles.templatePills}>
                {PAGE_TEMPLATES.map((tpl) => (
                  <Pressable
                    key={tpl.id}
                    onPress={() => {
                      handleApplyTemplateWithLock(tpl.id);
                      setActiveToolSheet('none');
                    }}
                    style={styles.tplChip}
                  >
                    <Text style={styles.tplChipText}>{tpl.name}</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Sticky Note / Banner composer modal */}
        <Modal
          visible={textModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setTextModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.sheetCard}>
              <View style={styles.composerHeader}>
                <Pressable onPress={() => setTextModalOpen(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.sheetTitle}>
                  {composerMode === 'sticky_note' ? 'Sticky Note' : 'Banner Label'}
                </Text>
                <Pressable onPress={handleConfirmTextComposer}>
                  <Text style={styles.doneText}>Done</Text>
                </Pressable>
              </View>

              <TextInput
                value={draftText}
                onChangeText={setDraftText}
                multiline={composerMode !== 'banner'}
                autoFocus
                placeholder="Write your thoughts..."
                placeholderTextColor={DIARY_THEME.inkMuted}
                style={[
                  styles.composerInput,
                  composerMode === 'sticky_note' && {
                    backgroundColor: draftNoteColor,
                    ...resolveNativeFontStyleProps(draftFontId),
                  },
                  { color: composerMode === 'banner' ? DIARY_THEME.inkPrimary : draftColor },
                ]}
              />

              {composerMode !== 'banner' ? (
                <>
                  <View style={styles.pickerHeaderRow}>
                    <Text style={styles.pickerLabel}>Typography</Text>
                    <Pressable
                      onPress={() => {
                        setDraftFontCategory('all');
                        setDraftFontId(DEFAULT_TEXT_FONT_ID);
                      }}
                      disabled={draftFontId === DEFAULT_TEXT_FONT_ID}
                      style={[
                        styles.composerResetBtn,
                        draftFontId === DEFAULT_TEXT_FONT_ID && { opacity: 0.45 },
                      ]}
                    >
                      <Text style={styles.composerResetText}>Default</Text>
                    </Pressable>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginBottom: 8 }}
                  >
                    <View style={styles.optionRow}>
                      {FONT_CATEGORY_OPTIONS.map((cat) => {
                        const catActive = draftFontCategory === cat.id;
                        return (
                          <Pressable
                            key={cat.id}
                            onPress={() => setDraftFontCategory(cat.id)}
                            style={[
                              styles.composerCatPill,
                              catActive && styles.composerCatPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.composerCatText,
                                catActive && styles.composerCatTextActive,
                              ]}
                            >
                              {cat.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.optionRow}>
                      {TEXT_FONT_OPTIONS.filter(
                        (f) => draftFontCategory === 'all' || f.category === draftFontCategory
                      ).map((font) => {
                        const active = draftFontId === font.id;
                        const previewStyle = resolveNativeFontStyleProps(font.id);
                        return (
                          <Pressable
                            key={font.id}
                            onPress={() => setDraftFontId(font.id)}
                            style={[styles.fontChip, active && styles.fontChipActive]}
                          >
                            <Text
                              style={[
                                styles.fontChipText,
                                {
                                  fontFamily: previewStyle.fontFamily,
                                  fontWeight: previewStyle.fontWeight,
                                  fontStyle: previewStyle.fontStyle,
                                },
                                active && styles.fontChipTextActive,
                              ]}
                            >
                              {font.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>

                  <Text style={[styles.pickerLabel, { marginTop: 14, marginBottom: 8 }]}>
                    Note Color
                  </Text>
                  <View style={styles.colorDots}>
                    {STICKY_NOTE_COLORS.map((hex) => {
                      const selected = draftNoteColor === hex;
                      return (
                        <Pressable
                          key={hex}
                          onPress={() => setDraftNoteColor(hex)}
                          style={[
                            styles.colorDot,
                            { backgroundColor: hex },
                            selected && styles.colorDotSelected,
                          ]}
                        />
                      );
                    })}
                  </View>
                </>
              ) : null}
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DIARY_THEME.bgDesk,
  },
  rootInner: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: DIARY_THEME.inkSecondary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    zIndex: 30,
    backgroundColor: DIARY_THEME.bgDesk,
  },
  pillBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  historyGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  layersTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 19,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  layersTopText: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  savePill: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  savedPill: {
    backgroundColor: DIARY_THEME.bgSoft,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  savePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFDF8',
  },
  savedPillText: {
    color: DIARY_THEME.inkSecondary,
  },
  recoveryBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFF3D6',
    borderWidth: 1,
    borderColor: '#E5CE95',
  },
  recoveryText: {
    fontSize: 12,
    color: '#5C451C',
    fontWeight: '600',
  },
  recoveryDismiss: {
    fontSize: 12,
    color: DIARY_THEME.accentTerracotta,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  toolbarSlot: {
    width: '100%',
    zIndex: 60,
    elevation: 12,
    backgroundColor: 'transparent',
  },
  bottomSpacer: {
    width: '100%',
    backgroundColor: DIARY_THEME.bgDesk,
  },
  bottomDock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: DIARY_THEME.bgCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  dockItem: {
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
  },
  dockLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(40, 28, 18, 0.35)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: DIARY_THEME.bgDesk,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  stickerSheetSafe: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    marginBottom: 12,
  },
  decorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  decorCard: {
    width: '31%',
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  decorSwatch: {
    width: 44,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.12)',
  },
  decorName: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  paperList: {
    flexDirection: 'row',
    gap: 10,
  },
  paperItem: {
    alignItems: 'center',
    padding: 8,
    borderRadius: 12,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  paperItemActive: {
    borderColor: DIARY_THEME.accentTerracotta,
    borderWidth: 2,
  },
  paperPreview: {
    width: 44,
    height: 58,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderStrong,
  },
  paperName: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  templatePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tplChip: {
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tplChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  composerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cancelText: {
    fontSize: 15,
    color: DIARY_THEME.inkSecondary,
    fontWeight: '600',
  },
  doneText: {
    fontSize: 15,
    color: DIARY_THEME.accentTerracotta,
    fontWeight: '700',
  },
  composerInput: {
    minHeight: 120,
    maxHeight: 200,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  pickerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  composerResetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    backgroundColor: DIARY_THEME.bgCard,
  },
  composerResetText: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.accentTerracotta,
  },
  composerCatPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  composerCatPillActive: {
    backgroundColor: DIARY_THEME.inkPrimary,
  },
  composerCatText: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  composerCatTextActive: {
    color: '#FFFDF8',
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fontChip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  fontChipActive: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    borderColor: DIARY_THEME.accentTerracotta,
  },
  fontChipText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: DIARY_THEME.inkPrimary,
  },
  fontChipTextActive: {
    color: '#FFFDF8',
  },
  colorDots: {
    flexDirection: 'row',
    gap: 10,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderStrong,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: DIARY_THEME.accentTerracotta,
  },
  viewOnlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#ECEEF3',
    borderWidth: 1,
    borderColor: '#D6DBE5',
  },
  viewOnlyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
});
