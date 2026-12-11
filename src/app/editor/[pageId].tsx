import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Keyboard,
  Modal,
  Platform,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSkiaImageMap } from '@/canvas/useSkiaImageMap';
import {
  INK_COLOR_PALETTE,
  LOGICAL_PAGE_DIMENSIONS,
  PAPER_BACKGROUNDS,
  STICKY_NOTE_COLORS,
  TEXT_FONT_OPTIONS,
} from '@/document/constants';
import { DECORATIVE_PRESETS } from '@/document/decoratives';
import {
  appendLogicalStrokeToDrawing,
  createDecorativeObject,
  createDrawingFromLogicalStroke,
  createPhotoObject,
  createStickerObject,
  createStickyNoteObject,
  createTextObject,
} from '@/document/factories';
import { findOverlappingObjects } from '@/document/layers';
import { PAGE_TEMPLATES } from '@/document/templates';
import {
  DrawingPoint,
  LocalAsset,
  PageObject,
  PhotoFrameStyle,
  TextFontId,
  TextObjectContent,
} from '@/document/types';
import { ContextualObjectBar } from '@/editor/ContextualObjectBar';
import { DrawToolbar } from '@/editor/DrawToolbar';
import { InteractiveCanvas } from '@/editor/InteractiveCanvas';
import { LayerPanel } from '@/editor/LayerPanel';
import { StickerBrowser } from '@/editor/StickerBrowser';
import { TextFormattingToolbar } from '@/editor/TextFormattingToolbar';
import { useEditorStore } from '@/store/useEditorStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

export default function JournalPageEditorScreen() {
  const { pageId } = useLocalSearchParams<{ pageId: string }>();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const activePage = useEditorStore((state) => state.activePage);
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const past = useEditorStore((state) => state.past);
  const future = useEditorStore((state) => state.future);
  const isLoading = useEditorStore((state) => state.isLoading);
  const isDirty = useEditorStore((state) => state.isDirty);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const hasRecoveredDraft = useEditorStore((state) => state.hasRecoveredDraft);
  const activeToolSheet = useEditorStore((state) => state.activeToolSheet);

  const openPage = useEditorStore((state) => state.openPage);
  const selectObject = useEditorStore((state) => state.selectObject);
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
  const deleteObject = useEditorStore((state) => state.deleteObject);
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

  const assets = useLibraryStore((state) => state.assets);
  const loadAssets = useLibraryStore((state) => state.loadAssets);
  const importPhotoAsset = useLibraryStore((state) => state.importPhotoAsset);
  const loadJournalPages = useLibraryStore((state) => state.loadJournalPages);

  // Drawing mode state
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [drawColor, setDrawColor] = useState(INK_COLOR_PALETTE[0]);
  const [drawStrokeWidth, setDrawStrokeWidth] = useState(8);
  const activeDrawingIdRef = useRef<string | null>(null);

  // Inline text editing + keyboard tracking
  const [editingTextObjectId, setEditingTextObjectId] = useState<string | null>(
    null
  );
  const editingTextIdRef = useRef<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [baseRootHeight, setBaseRootHeight] = useState(windowHeight);
  const [currentRootHeight, setCurrentRootHeight] = useState(windowHeight);
  const [stageBounds, setStageBounds] = useState({ y: 64, height: 480 });
  const canvasShiftY = useSharedValue(0);

  // Sticky Note / Banner composer modal state
  const [textModalOpen, setTextModalOpen] = useState(false);
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [composerMode, setComposerMode] = useState<'sticky_note' | 'banner'>(
    'sticky_note'
  );
  const [draftText, setDraftText] = useState('');
  const [draftFontId, setDraftFontId] = useState<TextFontId>('handwriting');
  const [draftColor, setDraftColor] = useState(INK_COLOR_PALETTE[0]);
  const [draftNoteColor, setDraftNoteColor] = useState(STICKY_NOTE_COLORS[0]);

  useEffect(() => {
    if (!pageId) return;
    activeDrawingIdRef.current = null;
    void openPage(pageId);
    void loadAssets();
  }, [loadAssets, openPage, pageId]);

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

  useEffect(() => {
    editingTextIdRef.current = editingTextObjectId;
  }, [editingTextObjectId]);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      if (Platform.OS === 'android' && editingTextIdRef.current) {
        const id = editingTextIdRef.current;
        editingTextIdRef.current = null;
        setEditingTextObjectId(null);
        const latestPage = useEditorStore.getState().activePage;
        const target = latestPage?.objects.find((o) => o.id === id);
        if (
          target &&
          target.objectType === 'text' &&
          target.content.text.trim().length === 0
        ) {
          useEditorStore.getState().deleteObject(target.id);
        }
      }
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const assetsById = useMemo(() => {
    const map: Record<string, LocalAsset> = {};
    for (const asset of assets) {
      map[asset.id] = asset;
    }
    return map;
  }, [assets]);

  const imagesByAssetId = useSkiaImageMap(activePage, assetsById);

  const selectedObject = useMemo(() => {
    if (!activePage || !selectedObjectId) return null;
    return activePage.objects.find((obj) => obj.id === selectedObjectId) ?? null;
  }, [activePage, selectedObjectId]);

  const overlappingCount = useMemo(() => {
    if (!activePage || !selectedObjectId) return 0;
    return findOverlappingObjects(activePage.objects, selectedObjectId).length;
  }, [activePage, selectedObjectId]);

  const isKeyboardOpen = keyboardHeight > 0;
  const windowResizedDelta = Math.max(0, baseRootHeight - currentRootHeight);
  const keyboardToolbarBottom = Math.max(
    0,
    keyboardHeight - windowResizedDelta
  );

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

  // Keep active inline text box cleanly visible above keyboard & formatting bar
  useEffect(() => {
    if (!isKeyboardOpen || !editingTextObjectId || !activePage) {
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

    const canvasTopOnScreen =
      stageBounds.y + Math.max(0, (stageBounds.height - canvasHeight) / 2);
    const boxBottomOnScreen =
      canvasTopOnScreen +
      (editingObj.position.y + editingObj.dimensions.height / 2) * canvasScale;
    const boxTopOnScreen =
      canvasTopOnScreen +
      (editingObj.position.y - editingObj.dimensions.height / 2) * canvasScale;

    const toolbarReserve = 68;
    const visibleBottomLimit = windowHeight - keyboardHeight - toolbarReserve;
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
    keyboardHeight,
    stageBounds.height,
    stageBounds.y,
    windowHeight,
  ]);

  const stageAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: canvasShiftY.get() }],
  }));

  async function handleBack() {
    setEditingTextObjectId(null);
    Keyboard.dismiss();
    const journalId = activePage?.journalId;
    await closeEditor();
    if (journalId) {
      await loadJournalPages(journalId);
    }
    router.back();
  }

  async function handleManualSave() {
    setEditingTextObjectId(null);
    Keyboard.dismiss();
    const saved = await commitSave();
    if (saved) {
      await loadJournalPages(saved.journalId);
    }
  }

  function enterDrawMode() {
    setEditingTextObjectId(null);
    Keyboard.dismiss();
    selectObject(null);
    setActiveToolSheet('none');
    activeDrawingIdRef.current = null;
    setDrawColor(
      activePage?.background.backgroundId === 'midnight-sky'
        ? '#FBF6EE'
        : INK_COLOR_PALETTE[0]
    );
    setIsDrawingMode(true);
  }

  function exitDrawMode() {
    setIsDrawingMode(false);
    activeDrawingIdRef.current = null;
  }

  const handleCompleteStroke = useCallback(
    (points: DrawingPoint[]) => {
      const currentPage = useEditorStore.getState().activePage;
      if (!currentPage) return;

      const existingId = activeDrawingIdRef.current;
      const existingObj = existingId
        ? currentPage.objects.find(
          (o) => o.id === existingId && o.objectType === 'drawing'
        )
        : undefined;

      if (existingObj && existingObj.objectType === 'drawing') {
        updateObject(existingObj.id, (obj) =>
          obj.objectType === 'drawing'
            ? appendLogicalStrokeToDrawing(obj, points, drawColor, drawStrokeWidth)
            : obj
        );
      } else {
        const created = createDrawingFromLogicalStroke(
          currentPage.objects.length + 1,
          points,
          drawColor,
          drawStrokeWidth
        );
        activeDrawingIdRef.current = created.id;
        addObject(created);
        selectObject(null);
      }
    },
    [addObject, drawColor, drawStrokeWidth, selectObject, updateObject]
  );

  function handleAddNewText() {
    if (!activePage) return;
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
    addObject(created);
    commitHistoryCheckpoint();
    setEditingTextObjectId(created.id);
  }

  const handleStartEditingText = useCallback(
    (obj: PageObject) => {
      if (obj.objectType !== 'text' || obj.locked) return;
      commitHistoryCheckpoint();
      selectObject(obj.id);
      setEditingTextObjectId(obj.id);
    },
    [commitHistoryCheckpoint, selectObject]
  );

  const handleChangeInlineText = useCallback(
    (objectId: string, nextText: string) => {
      updateObjectSilent(objectId, (obj) =>
        obj.objectType === 'text'
          ? { ...obj, content: { ...obj.content, text: nextText } }
          : obj
      );
    },
    [updateObjectSilent]
  );

  const handleFinishEditingText = useCallback(() => {
    const currentEditingId = editingTextObjectId;
    setEditingTextObjectId(null);
    Keyboard.dismiss();

    if (!currentEditingId) return;
    const latestPage = useEditorStore.getState().activePage;
    const target = latestPage?.objects.find((o) => o.id === currentEditingId);
    if (
      target &&
      target.objectType === 'text' &&
      target.content.text.trim().length === 0
    ) {
      deleteObject(target.id);
    }
  }, [deleteObject, editingTextObjectId]);

  const handleUpdateSelectedTextContent = useCallback(
    (patch: Partial<TextObjectContent>) => {
      if (!selectedObject || selectedObject.objectType !== 'text') return;
      updateObject(selectedObject.id, (obj) =>
        obj.objectType === 'text'
          ? { ...obj, content: { ...obj.content, ...patch } }
          : obj
      );
    },
    [selectedObject, updateObject]
  );

  function openNewStickyNoteModal() {
    setEditingTextObjectId(null);
    Keyboard.dismiss();
    setComposerMode('sticky_note');
    setEditingObjectId(null);
    setDraftText('');
    setDraftFontId('handwriting');
    setDraftColor('#4A3B2C');
    setDraftNoteColor(STICKY_NOTE_COLORS[0]);
    setTextModalOpen(true);
  }

  const openEditForObject = useCallback(
    (obj: PageObject) => {
      if (obj.objectType === 'text') {
        handleStartEditingText(obj);
        return;
      }
      if (obj.objectType === 'sticky_note') {
        setComposerMode('sticky_note');
        setEditingObjectId(obj.id);
        setDraftText(obj.content.text);
        setDraftFontId(obj.content.fontId);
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
    },
    [handleStartEditingText]
  );

  function handleConfirmTextComposer() {
    const trimmed = draftText.trim();
    if (!trimmed || !activePage) {
      setTextModalOpen(false);
      return;
    }

    if (editingObjectId) {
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
      addObject(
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
    setEditingTextObjectId(null);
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

    addObject(
      createPhotoObject(
        localAsset.id,
        localAsset.width,
        localAsset.height,
        activePage.objects.length + 1
      )
    );
  }

  function nudgeSelected(dx: number, dy: number) {
    if (!selectedObject || selectedObject.locked) return;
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
    updateObject(selectedObject.id, (obj) =>
      obj.objectType === 'photo'
        ? { ...obj, content: { ...obj.content, frameStyle: nextFrame } }
        : obj
    );
  }

  if (isLoading || !activePage) {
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
    selectedObject?.objectType === 'text' &&
    !selectedObject.locked &&
    !isDrawingMode;

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top', 'bottom']}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        setCurrentRootHeight(h);
        if (!isKeyboardOpen && h > baseRootHeight - 40) {
          setBaseRootHeight(h);
        }
      }}
    >
      {/* Minimal floating top chrome */}
      <View style={styles.topBar}>
        <Pressable onPress={() => void handleBack()} style={styles.pillBtn}>
          <Ionicons name="chevron-back" size={20} color={DIARY_THEME.inkPrimary} />
        </Pressable>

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

      {/* Freeform Skia canvas stage */}
      <View
        style={styles.stage}
        onLayout={(e) => {
          const { y, height } = e.nativeEvent.layout;
          setStageBounds({ y, height });
        }}
      >
        <Animated.View style={stageAnimatedStyle}>
          <InteractiveCanvas
            page={activePage}
            width={canvasWidth}
            height={canvasHeight}
            imagesByAssetId={imagesByAssetId}
            selectedObjectId={selectedObjectId}
            editingTextObjectId={editingTextObjectId}
            isDrawingMode={isDrawingMode}
            drawColor={drawColor}
            drawStrokeWidth={drawStrokeWidth}
            gesturesEnabled={!textModalOpen && activeToolSheet === 'none'}
            onSelectObject={selectObject}
            onDoubleTapObject={openEditForObject}
            onStartEditingText={handleStartEditingText}
            onChangeInlineText={handleChangeInlineText}
            onFinishEditingText={handleFinishEditingText}
            onCommitTransform={updateObjectTransform}
            onDeleteObject={deleteObject}
            onToggleLockObject={toggleLockObject}
            onCompleteStroke={handleCompleteStroke}
          />
        </Animated.View>
      </View>

      {/* Contextual toolbar (hidden while keyboard is open to keep focus on text formatting) */}
      {selectedObject && !isDrawingMode && !isKeyboardOpen ? (
        <ContextualObjectBar
          object={selectedObject}
          overlappingCount={overlappingCount}
          // onEdit={openEditForObject}
          onDuplicate={() => duplicateObject(selectedObject.id)}
          onBringForward={() => bringForward(selectedObject.id)}
          onSendBackward={() => sendBackward(selectedObject.id)}
          onBringToFront={() => bringToFront(selectedObject.id)}
          onSendToBack={() => sendToBack(selectedObject.id)}
          // onToggleLock={() => toggleLockObject(selectedObject.id)}
          onCycleOverlap={cycleOverlappingSelection}
          onOpenLayers={() => setActiveToolSheet('layers')}
          onNudge={nudgeSelected}
          onCyclePhotoFrame={handleCyclePhotoFrame}
        />
      ) : null}

      {/* Text formatting toolbar: docked above main toolbar when keyboard closed, above keyboard when open */}
      {showTextFormattingBar && !isKeyboardOpen ? (
        <TextFormattingToolbar
          content={selectedObject.content}
          isKeyboardOpen={false}
          isEditingText={Boolean(editingTextObjectId)}
          onUpdateContent={handleUpdateSelectedTextContent}
          onStartEditing={() => handleStartEditingText(selectedObject)}
          onDoneEditing={handleFinishEditingText}
        />
      ) : null}

      {/* Bottom dock OR Drawing toolbar (hidden when keyboard is open) */}
      {!isKeyboardOpen ? (
        isDrawingMode ? (
          <DrawToolbar
            drawColor={drawColor}
            drawStrokeWidth={drawStrokeWidth}
            canUndo={past.length > 0}
            onSelectColor={setDrawColor}
            onSelectStrokeWidth={setDrawStrokeWidth}
            onUndo={undo}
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

      {/* Keyboard-attached text formatting toolbar */}
      {showTextFormattingBar && isKeyboardOpen ? (
        <View
          style={[
            styles.keyboardToolbarOverlay,
            { bottom: keyboardToolbarBottom },
          ]}
        >
          <TextFormattingToolbar
            content={selectedObject.content}
            isKeyboardOpen
            isEditingText={Boolean(editingTextObjectId)}
            onUpdateContent={handleUpdateSelectedTextContent}
            onStartEditing={() => handleStartEditingText(selectedObject)}
            onDoneEditing={handleFinishEditingText}
          />
        </View>
      ) : null}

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
              addObject(
                createStickerObject(sticker.id, activePage.objects.length + 1, {
                  centerX: activePage.dimensions.width / 2,
                  centerY: activePage.dimensions.height / 2,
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
        onClose={() => setActiveToolSheet('none')}
        onSelectObject={selectObject}
        onReorder={reorderObjects}
        onToggleLock={toggleLockObject}
        onRename={renameObject}
        onBringToFront={bringToFront}
        onSendToBack={sendToBack}
        onDelete={deleteObject}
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
                    addObject(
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
                    applyTemplate(tpl.id);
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
                },
                { color: composerMode === 'banner' ? DIARY_THEME.inkPrimary : draftColor },
              ]}
            />

            {composerMode !== 'banner' ? (
              <>
                <Text style={styles.pickerLabel}>Typography</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.optionRow}>
                    {TEXT_FONT_OPTIONS.map((font) => {
                      const active = draftFontId === font.id;
                      return (
                        <Pressable
                          key={font.id}
                          onPress={() => setDraftFontId(font.id)}
                          style={[styles.fontChip, active && styles.fontChipActive]}
                        >
                          <Text
                            style={[
                              styles.fontChipText,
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

                <Text style={styles.pickerLabel}>Note Color</Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DIARY_THEME.bgDesk,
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
  },
  keyboardToolbarOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 60,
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
  pickerLabel: {
    marginTop: 14,
    marginBottom: 8,
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fontChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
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
    fontSize: 12,
    fontWeight: '600',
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
});
