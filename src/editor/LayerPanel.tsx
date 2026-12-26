import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { getStickerThumbnailSource } from '@/stickers/stickerModules';
import {
  getObjectDisplayLabel,
  getObjectsTopToBottom,
} from '@/document/layers';
import { LocalAsset, PageObject, PageObjectType } from '@/document/types';
import { ElementLockInfo, ElementLocksMap } from '@/services/elementLockService';
import { resolveAssetUri } from '@/storage/assetManager';
import { DIARY_THEME } from '@/theme/diaryTheme';

const ROW_HEIGHT = 68;
const ROW_GAP = 8;
const SLOT_STRIDE = ROW_HEIGHT + ROW_GAP;

interface LayerPanelProps {
  visible: boolean;
  objects: PageObject[];
  selectedObjectId: string | null;
  assetsById: Record<string, LocalAsset>;
  elementLocks?: ElementLocksMap;
  currentUserId?: string;
  onLockedElementTap?: (object: PageObject, lock: ElementLockInfo) => void;
  onClose: () => void;
  onSelectObject: (objectId: string) => void;
  onReorder: (orderedIdsTopToBottom: string[]) => void;
  onToggleLock: (objectId: string) => void;
  onRename: (objectId: string, name: string) => void;
  onBringToFront: (objectId: string) => void;
  onSendToBack: (objectId: string) => void;
  onDelete: (objectId: string) => void;
}

function getTypeLabel(type: PageObjectType): string {
  switch (type) {
    case 'text':
      return 'Text';
    case 'photo':
      return 'Photo';
    case 'sticker':
      return 'Sticker';
    case 'sticky_note':
      return 'Sticky Note';
    case 'drawing':
      return 'Drawing';
    case 'decorative':
      return 'Decorative';
  }
}

function LayerThumbnail({
  object,
  assetsById,
}: {
  object: PageObject;
  assetsById: Record<string, LocalAsset>;
}) {
  if (object.objectType === 'photo') {
    const asset = assetsById[object.content.assetId];
    const uri = asset ? resolveAssetUri(asset) : null;
    if (uri) {
      return (
        <Image source={{ uri }} style={styles.photoThumb} resizeMode="cover" />
      );
    }
    return (
      <View style={[styles.thumbBox, { backgroundColor: '#EDE4D6' }]}>
        <Ionicons name="image-outline" size={18} color={DIARY_THEME.inkSecondary} />
      </View>
    );
  }

  if (object.objectType === 'sticker') {
    const src = getStickerThumbnailSource(object.content.stickerId);
    return (
      <View style={[styles.thumbBox, { backgroundColor: '#FAF7F2' }]}>
        {src ? (
          <Image source={src} style={styles.stickerThumb} resizeMode="contain" />
        ) : (
          <Ionicons name="sparkles-outline" size={18} color={DIARY_THEME.inkMuted} />
        )}
      </View>
    );
  }

  if (object.objectType === 'sticky_note') {
    return (
      <View
        style={[styles.thumbBox, { backgroundColor: object.content.noteColor }]}
      >
        <Ionicons name="document-text-outline" size={18} color={object.content.textColor} />
      </View>
    );
  }

  if (object.objectType === 'text') {
    return (
      <View style={[styles.thumbBox, { backgroundColor: DIARY_THEME.bgSoft }]}>
        <Text style={[styles.textBadge, { color: object.content.color }]}>T</Text>
      </View>
    );
  }

  if (object.objectType === 'drawing') {
    const strokeColor = object.content.strokes[0]?.color ?? DIARY_THEME.inkPrimary;
    return (
      <View style={[styles.thumbBox, { backgroundColor: DIARY_THEME.bgSoft }]}>
        <Ionicons name="brush" size={18} color={strokeColor} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.thumbBox,
        { backgroundColor: object.content.primaryColor },
      ]}
    >
      <Ionicons name="ribbon-outline" size={18} color="#FFFDF8" />
    </View>
  );
}

function DraggableLayerRow({
  object,
  index,
  totalCount,
  isSelected,
  lockedByOther,
  assetsById,
  dragFromIndex,
  dragToIndex,
  dragOffsetY,
  onDropReorder,
  onSelect,
  onLockedTap,
  onToggleLock,
  onStartRename,
  onDelete,
}: {
  object: PageObject;
  index: number;
  totalCount: number;
  isSelected: boolean;
  lockedByOther: ElementLockInfo | null;
  assetsById: Record<string, LocalAsset>;
  dragFromIndex: SharedValue<number>;
  dragToIndex: SharedValue<number>;
  dragOffsetY: SharedValue<number>;
  onDropReorder: (fromIdx: number, toIdx: number) => void;
  onSelect: () => void;
  onLockedTap: () => void;
  onToggleLock: () => void;
  onStartRename: () => void;
  onDelete: () => void;
}) {
  const dragGesture = Gesture.Pan()
    .enabled(!lockedByOther)
    .minDistance(2)
    .onStart(() => {
      dragFromIndex.set(index);
      dragToIndex.set(index);
      dragOffsetY.set(0);
    })
    .onUpdate((e) => {
      dragOffsetY.set(e.translationY);
      const rawTarget = Math.round(index + e.translationY / SLOT_STRIDE);
      const clamped = Math.max(0, Math.min(totalCount - 1, rawTarget));
      dragToIndex.set(clamped);
    })
    .onEnd(() => {
      const from = dragFromIndex.get();
      const to = dragToIndex.get();
      dragFromIndex.set(-1);
      dragToIndex.set(-1);
      dragOffsetY.set(0);
      if (from !== -1 && to !== -1 && from !== to) {
        runOnJS(onDropReorder)(from, to);
      }
    })
    .onFinalize(() => {
      dragFromIndex.set(-1);
      dragToIndex.set(-1);
      dragOffsetY.set(0);
    });

  const animatedRowStyle = useAnimatedStyle(() => {
    const from = dragFromIndex.get();
    const to = dragToIndex.get();

    if (from === -1) {
      return {
        transform: [{ translateY: 0 }, { scale: 1 }],
        zIndex: 1,
      };
    }

    if (from === index) {
      return {
        transform: [{ translateY: dragOffsetY.get() }, { scale: 1.02 }],
        zIndex: 50,
      };
    }

    let shift = 0;
    if (from < to && index > from && index <= to) {
      shift = -SLOT_STRIDE;
    } else if (from > to && index >= to && index < from) {
      shift = SLOT_STRIDE;
    }

    return {
      transform: [{ translateY: shift }, { scale: 1 }],
      zIndex: 1,
    };
  });

  const label = getObjectDisplayLabel(object);

  return (
    <Animated.View style={[styles.rowWrap, animatedRowStyle]}>
      <Pressable
        onPress={lockedByOther ? onLockedTap : onSelect}
        style={[
          styles.rowCard,
          isSelected && styles.rowCardSelected,
          (object.locked || Boolean(lockedByOther)) && styles.rowCardLocked,
          Boolean(lockedByOther) && styles.rowCardOtherLocked,
        ]}
      >
        <GestureDetector gesture={dragGesture}>
          <Animated.View style={styles.dragGrip}>
            <Ionicons
              name={lockedByOther ? 'lock-closed' : 'reorder-three-outline'}
              size={lockedByOther ? 16 : 22}
              color={lockedByOther ? '#A65D43' : DIARY_THEME.inkMuted}
            />
          </Animated.View>
        </GestureDetector>

        <LayerThumbnail object={object} assetsById={assetsById} />

        <View style={styles.rowInfo}>
          <Text numberOfLines={1} style={styles.rowTitle}>
            {label}
          </Text>
          <View style={styles.rowMetaRow}>
            <Text style={styles.rowMetaText}>
              {getTypeLabel(object.objectType)} • Layer {object.layerOrder}
            </Text>
            {lockedByOther ? (
              <Text numberOfLines={1} style={styles.otherLockedTag}>
                {lockedByOther.username} editing
              </Text>
            ) : object.locked ? (
              <Text style={styles.lockedTag}>Locked</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.rowActions}>
          <Pressable
            hitSlop={6}
            onPress={lockedByOther ? onLockedTap : onStartRename}
            style={[styles.rowIconBtn, lockedByOther && styles.disabledAction]}
          >
            <Ionicons name="pencil-outline" size={16} color={DIARY_THEME.inkSecondary} />
          </Pressable>

          <Pressable
            hitSlop={6}
            onPress={lockedByOther ? onLockedTap : onToggleLock}
            style={[styles.rowIconBtn, lockedByOther && styles.disabledAction]}
          >
            <Ionicons
              name={object.locked ? 'lock-closed' : 'lock-open-outline'}
              size={16}
              color={
                object.locked
                  ? DIARY_THEME.accentGold
                  : DIARY_THEME.inkSecondary
              }
            />
          </Pressable>

          <Pressable
            hitSlop={6}
            onPress={lockedByOther ? onLockedTap : onDelete}
            style={[styles.rowIconBtn, lockedByOther && styles.disabledAction]}
          >
            <Ionicons name="trash-outline" size={16} color={DIARY_THEME.accentDanger} />
          </Pressable>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function LayerPanel({
  visible,
  objects,
  selectedObjectId,
  assetsById,
  elementLocks,
  currentUserId = '',
  onLockedElementTap,
  onClose,
  onSelectObject,
  onReorder,
  onToggleLock,
  onRename,
  onBringToFront,
  onSendToBack,
  onDelete,
}: LayerPanelProps) {
  const orderedTopToBottom = useMemo(
    () => getObjectsTopToBottom(objects),
    [objects]
  );

  const dragFromIndex = useSharedValue(-1);
  const dragToIndex = useSharedValue(-1);
  const dragOffsetY = useSharedValue(0);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const selectedObject = orderedTopToBottom.find(
    (o) => o.id === selectedObjectId
  );

  function handleDropReorder(fromIdx: number, toIdx: number) {
    const ids = orderedTopToBottom.map((o) => o.id);
    const [moved] = ids.splice(fromIdx, 1);
    if (!moved) return;
    ids.splice(toIdx, 0, moved);
    onReorder(ids);
  }

  function startRename(obj: PageObject) {
    setRenamingId(obj.id);
    setRenameText(obj.name ?? getObjectDisplayLabel(obj));
  }

  function commitRename() {
    if (renamingId) {
      onRename(renamingId, renameText);
    }
    setRenamingId(null);
    setRenameText('');
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Layers ({orderedTopToBottom.length})</Text>
              <Text style={styles.subtitle}>
                Drag handles to reorder • Top is frontmost
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={DIARY_THEME.inkPrimary} />
            </Pressable>
          </View>

          {selectedObject ? (
            <View style={styles.quickOrderRow}>
              <Pressable
                onPress={() => onBringToFront(selectedObject.id)}
                style={styles.quickBtn}
              >
                <Ionicons name="push-outline" size={14} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.quickBtnText}>Bring to Front</Text>
              </Pressable>

              <Pressable
                onPress={() => onSendToBack(selectedObject.id)}
                style={styles.quickBtn}
              >
                <Ionicons
                  name="download-outline"
                  size={14}
                  color={DIARY_THEME.inkPrimary}
                />
                <Text style={styles.quickBtnText}>Send to Back</Text>
              </Pressable>
            </View>
          ) : null}

          {renamingId ? (
            <View style={styles.renameBar}>
              <TextInput
                value={renameText}
                onChangeText={setRenameText}
                autoFocus
                placeholder="Element name..."
                placeholderTextColor={DIARY_THEME.inkMuted}
                onSubmitEditing={commitRename}
                style={styles.renameInput}
              />
              <Pressable onPress={commitRename} style={styles.renameSaveBtn}>
                <Text style={styles.renameSaveText}>Save</Text>
              </Pressable>
            </View>
          ) : null}

          {orderedTopToBottom.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons
                name="layers-outline"
                size={36}
                color={DIARY_THEME.inkMuted}
              />
              <Text style={styles.emptyText}>
                Add text, photos, stickers, or drawings to manage layers here.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {orderedTopToBottom.map((obj, idx) => {
                const lock = elementLocks?.[obj.id];
                const lockedByOther =
                  lock && lock.userId !== currentUserId ? lock : null;
                return (
                  <DraggableLayerRow
                    key={obj.id}
                    object={obj}
                    index={idx}
                    totalCount={orderedTopToBottom.length}
                    isSelected={obj.id === selectedObjectId}
                    lockedByOther={lockedByOther}
                    assetsById={assetsById}
                    dragFromIndex={dragFromIndex}
                    dragToIndex={dragToIndex}
                    dragOffsetY={dragOffsetY}
                    onDropReorder={handleDropReorder}
                    onLockedTap={() => {
                      if (lockedByOther) {
                        onLockedElementTap?.(obj, lockedByOther);
                      }
                    }}
                    onSelect={() => {
                      onSelectObject(obj.id);
                      onClose();
                    }}
                    onToggleLock={() => onToggleLock(obj.id)}
                    onStartRename={() => startRename(obj)}
                    onDelete={() => onDelete(obj.id)}
                  />
                );
              })}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(40, 28, 18, 0.36)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '78%',
    backgroundColor: DIARY_THEME.bgDesk,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: DIARY_THEME.inkSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: DIARY_THEME.bgCard,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickOrderRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  quickBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  renameBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  renameInput: {
    flex: 1,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.accentTerracotta,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
  },
  renameSaveBtn: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  renameSaveText: {
    color: '#FFFDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyWrap: {
    paddingVertical: 36,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 13,
    color: DIARY_THEME.inkSecondary,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  listScroll: {
    maxHeight: 420,
  },
  listContent: {
    gap: ROW_GAP,
    paddingBottom: 12,
  },
  rowWrap: {
    height: ROW_HEIGHT,
  },
  rowCard: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    backgroundColor: DIARY_THEME.bgCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  rowCardSelected: {
    borderColor: DIARY_THEME.accentTerracotta,
    borderWidth: 2,
    backgroundColor: '#FFF9F0',
  },
  rowCardLocked: {
    opacity: 0.92,
  },
  rowCardOtherLocked: {
    borderColor: '#E5BFA8',
    backgroundColor: '#FDF6F2',
  },
  otherLockedTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#A65D43',
    backgroundColor: '#FBEAE4',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    maxWidth: 110,
  },
  disabledAction: {
    opacity: 0.35,
  },
  dragGrip: {
    width: 28,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.1)',
  },
  photoThumb: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  stickerThumb: {
    width: 34,
    height: 34,
  },
  textBadge: {
    fontSize: 20,
    fontWeight: '700',
  },
  rowInfo: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  rowMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  rowMetaText: {
    fontSize: 11,
    color: DIARY_THEME.inkSecondary,
  },
  lockedTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8B651F',
    backgroundColor: '#F7E7B8',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rowIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
