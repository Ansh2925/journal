import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DRAWING_STROKE_WIDTHS, INK_COLOR_PALETTE } from '@/document/constants';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface DrawToolbarProps {
  drawColor: string;
  drawStrokeWidth: number;
  canUndo: boolean;
  onSelectColor: (color: string) => void;
  onSelectStrokeWidth: (width: number) => void;
  onUndo: () => void;
  onDone: () => void;
}

export function DrawToolbar({
  drawColor,
  drawStrokeWidth,
  canUndo,
  onSelectColor,
  onSelectStrokeWidth,
  onUndo,
  onDone,
}: DrawToolbarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.colorsRow}
        >
          {INK_COLOR_PALETTE.map((hex) => {
            const active = drawColor === hex;
            return (
              <Pressable
                key={hex}
                onPress={() => onSelectColor(hex)}
                style={[
                  styles.colorDot,
                  { backgroundColor: hex },
                  active && styles.colorDotActive,
                ]}
              />
            );
          })}
        </ScrollView>

        <View style={styles.actionsRow}>
          <Pressable
            disabled={!canUndo}
            onPress={onUndo}
            style={[styles.undoBtn, !canUndo && styles.disabledBtn]}
          >
            <Ionicons name="arrow-undo-outline" size={16} color={DIARY_THEME.inkPrimary} />
          </Pressable>

          <Pressable onPress={onDone} style={styles.doneBtn}>
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.sizesRow}>
        <Text style={styles.sizeLabel}>Pen Size</Text>
        <View style={styles.sizeDots}>
          {DRAWING_STROKE_WIDTHS.map((w) => {
            const active = drawStrokeWidth === w;
            const visualSize = Math.max(8, Math.min(22, w + 4));
            return (
              <Pressable
                key={w}
                onPress={() => onSelectStrokeWidth(w)}
                style={[styles.sizeBtn, active && styles.sizeBtnActive]}
              >
                <View
                  style={{
                    width: visualSize,
                    height: visualSize,
                    borderRadius: visualSize / 2,
                    backgroundColor: drawColor,
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: DIARY_THEME.bgCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  colorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 8,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderStrong,
  },
  colorDotActive: {
    borderWidth: 3,
    borderColor: DIARY_THEME.accentTerracotta,
    transform: [{ scale: 1.1 }],
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  undoBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: DIARY_THEME.bgSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  doneBtn: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFDF8',
  },
  sizesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sizeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  sizeDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sizeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: DIARY_THEME.bgSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sizeBtnActive: {
    borderWidth: 2,
    borderColor: DIARY_THEME.accentTerracotta,
  },
});
