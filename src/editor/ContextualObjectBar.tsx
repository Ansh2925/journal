import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageObject, PhotoFrameStyle } from '@/document/types';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface ContextualObjectBarProps {
  object: PageObject;
  overlappingCount: number;
  onEdit: (object: PageObject) => void;
  onDuplicate: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onToggleLock: () => void;
  onCycleOverlap: () => void;
  onOpenLayers: () => void;
  onDelete: () => void;
  onNudge: (dx: number, dy: number) => void;
  onCyclePhotoFrame: (nextFrame: PhotoFrameStyle) => void;
  onToggleStickerFlip: () => void;
}

const PHOTO_FRAME_CYCLE: PhotoFrameStyle[] = ['polaroid', 'taped', 'rounded', 'clean'];

export function ContextualObjectBar({
  object,
  overlappingCount,
  onEdit,
  onDuplicate,
  onBringForward,
  onSendBackward,
  onBringToFront,
  onSendToBack,
  onToggleLock,
  onCycleOverlap,
  onOpenLayers,
  onDelete,
  onNudge,
  onCyclePhotoFrame,
  onToggleStickerFlip,
}: ContextualObjectBarProps) {
  const isLocked = Boolean(object.locked);
  const canEditText =
    !isLocked &&
    (object.objectType === 'text' ||
      object.objectType === 'sticky_note' ||
      (object.objectType === 'decorative' && object.content.variant === 'ribbon_banner'));

  function handleNextFrame() {
    if (object.objectType !== 'photo' || isLocked) return;
    const idx = PHOTO_FRAME_CYCLE.indexOf(object.content.frameStyle);
    const next = PHOTO_FRAME_CYCLE[(idx + 1) % PHOTO_FRAME_CYCLE.length];
    onCyclePhotoFrame(next);
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          onPress={onToggleLock}
          style={[styles.pillAction, isLocked && styles.lockedPill]}
        >
          <Ionicons
            name={isLocked ? 'lock-open-outline' : 'lock-closed-outline'}
            size={14}
            color={isLocked ? '#8B651F' : DIARY_THEME.inkPrimary}
          />
          <Text style={styles.pillText}>{isLocked ? 'Unlock' : 'Lock'}</Text>
        </Pressable>

        {overlappingCount > 1 ? (
          <Pressable onPress={onCycleOverlap} style={styles.pillAction}>
            <Ionicons name="swap-vertical" size={14} color={DIARY_THEME.accentTerracotta} />
            <Text style={styles.pillText}>Cycle ({overlappingCount})</Text>
          </Pressable>
        ) : null}

        <Pressable onPress={onOpenLayers} style={styles.pillAction}>
          <Ionicons name="layers-outline" size={14} color={DIARY_THEME.inkPrimary} />
          <Text style={styles.pillText}>Layers</Text>
        </Pressable>

        {canEditText ? (
          <Pressable onPress={() => onEdit(object)} style={styles.pillAction}>
            <Ionicons name="pencil" size={14} color={DIARY_THEME.accentTerracotta} />
            <Text style={styles.pillText}>Edit</Text>
          </Pressable>
        ) : null}

        {!isLocked && object.objectType === 'photo' ? (
          <Pressable onPress={handleNextFrame} style={styles.pillAction}>
            <Ionicons name="albums-outline" size={14} color={DIARY_THEME.inkPrimary} />
            <Text style={styles.pillText}>Frame: {object.content.frameStyle}</Text>
          </Pressable>
        ) : null}

        {!isLocked && object.objectType === 'sticker' ? (
          <Pressable onPress={onToggleStickerFlip} style={styles.pillAction}>
            <Ionicons name="swap-horizontal" size={14} color={DIARY_THEME.inkPrimary} />
            <Text style={styles.pillText}>Flip</Text>
          </Pressable>
        ) : null}

        <Pressable onPress={onDuplicate} style={styles.pillAction}>
          <Ionicons name="copy-outline" size={14} color={DIARY_THEME.inkPrimary} />
          <Text style={styles.pillText}>Duplicate</Text>
        </Pressable>

        <View style={styles.divider} />

        <Pressable onPress={onSendToBack} style={styles.iconBtn}>
          <Ionicons name="download-outline" size={15} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <Pressable onPress={onSendBackward} style={styles.iconBtn}>
          <Ionicons name="arrow-down-circle-outline" size={17} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <Pressable onPress={onBringForward} style={styles.iconBtn}>
          <Ionicons name="arrow-up-circle-outline" size={17} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <Pressable onPress={onBringToFront} style={styles.iconBtn}>
          <Ionicons name="push-outline" size={15} color={DIARY_THEME.inkPrimary} />
        </Pressable>

        {!isLocked ? (
          <>
            <View style={styles.divider} />
            <Pressable onPress={() => onNudge(-24, 0)} style={styles.iconBtn}>
              <Ionicons name="arrow-back" size={15} color={DIARY_THEME.inkPrimary} />
            </Pressable>
            <Pressable onPress={() => onNudge(0, -24)} style={styles.iconBtn}>
              <Ionicons name="arrow-up" size={15} color={DIARY_THEME.inkPrimary} />
            </Pressable>
            <Pressable onPress={() => onNudge(0, 24)} style={styles.iconBtn}>
              <Ionicons name="arrow-down" size={15} color={DIARY_THEME.inkPrimary} />
            </Pressable>
            <Pressable onPress={() => onNudge(24, 0)} style={styles.iconBtn}>
              <Ionicons name="arrow-forward" size={15} color={DIARY_THEME.inkPrimary} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable onPress={onDelete} style={styles.iconBtn}>
              <Ionicons name="trash-outline" size={16} color={DIARY_THEME.accentDanger} />
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: DIARY_THEME.bgCard,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    borderRadius: 999,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  pillAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: DIARY_THEME.bgSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  lockedPill: {
    backgroundColor: '#F7E7B8',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
    textTransform: 'capitalize',
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: 18,
    backgroundColor: DIARY_THEME.borderWarm,
    marginHorizontal: 2,
  },
});
