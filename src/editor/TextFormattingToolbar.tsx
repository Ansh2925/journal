import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  INK_COLOR_PALETTE,
  TEXT_FONT_OPTIONS,
  TEXT_FONT_SIZES,
  TEXT_HIGHLIGHT_PALETTE,
} from '@/document/constants';
import { TextObjectContent } from '@/document/types';
import { DIARY_THEME } from '@/theme/diaryTheme';

type SubPickerKind = 'none' | 'font' | 'size' | 'color' | 'highlight' | 'spacing';

interface TextFormattingToolbarProps {
  content: TextObjectContent;
  isKeyboardOpen: boolean;
  isEditingText: boolean;
  onUpdateContent: (patch: Partial<TextObjectContent>) => void;
  onStartEditing: () => void;
  onDoneEditing: () => void;
}

const ALIGN_CYCLE: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
const LINE_HEIGHT_STEPS = [
  { label: 'Tight', value: 1.08 },
  { label: 'Normal', value: 1.28 },
  { label: 'Airy', value: 1.52 },
];

export function TextFormattingToolbar({
  content,
  isKeyboardOpen,
  isEditingText,
  onUpdateContent,
  onStartEditing,
  onDoneEditing,
}: TextFormattingToolbarProps) {
  const [subPicker, setSubPicker] = useState<SubPickerKind>('none');

  function toggleSubPicker(kind: SubPickerKind) {
    setSubPicker((prev) => (prev === kind ? 'none' : kind));
  }

  function handleCycleAlign() {
    const idx = ALIGN_CYCLE.indexOf(content.align);
    const next = ALIGN_CYCLE[(idx + 1) % ALIGN_CYCLE.length];
    onUpdateContent({ align: next });
  }

  const alignIcon =
    content.align === 'center'
      ? 'reorder-two-outline'
      : content.align === 'right'
        ? 'menu-outline'
        : 'reorder-three-outline';

  return (
    <View style={styles.wrapper}>
      {/* Inline popover strip above toolbar (keeps keyboard open) */}
      {subPicker !== 'none' ? (
        <View style={styles.subStrip}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.subStripContent}
          >
            {subPicker === 'font'
              ? TEXT_FONT_OPTIONS.map((font) => {
                  const active = content.fontId === font.id;
                  return (
                    <Pressable
                      key={font.id}
                      onPress={() => onUpdateContent({ fontId: font.id })}
                      style={[styles.subChip, active && styles.subChipActive]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          active && styles.subChipTextActive,
                        ]}
                      >
                        {font.label}
                      </Text>
                    </Pressable>
                  );
                })
              : null}

            {subPicker === 'size'
              ? TEXT_FONT_SIZES.map((sz) => {
                  const active = Math.round(content.fontSize) === sz;
                  return (
                    <Pressable
                      key={sz}
                      onPress={() => onUpdateContent({ fontSize: sz })}
                      style={[styles.sizeChip, active && styles.subChipActive]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          active && styles.subChipTextActive,
                        ]}
                      >
                        {sz}
                      </Text>
                    </Pressable>
                  );
                })
              : null}

            {subPicker === 'color'
              ? INK_COLOR_PALETTE.map((hex) => {
                  const active = content.color === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => onUpdateContent({ color: hex })}
                      style={[
                        styles.swatchCircle,
                        { backgroundColor: hex },
                        active && styles.swatchActive,
                      ]}
                    />
                  );
                })
              : null}

            {subPicker === 'highlight'
              ? TEXT_HIGHLIGHT_PALETTE.map((hex, idx) => {
                  const active = content.highlightColor === hex;
                  return (
                    <Pressable
                      key={hex ?? `none-${idx}`}
                      onPress={() => onUpdateContent({ highlightColor: hex })}
                      style={[
                        styles.swatchCircle,
                        {
                          backgroundColor: hex ?? '#FFFFFF',
                        },
                        active && styles.swatchActive,
                      ]}
                    >
                      {!hex ? (
                        <Ionicons
                          name="ban-outline"
                          size={15}
                          color={DIARY_THEME.inkMuted}
                        />
                      ) : null}
                    </Pressable>
                  );
                })
              : null}

            {subPicker === 'spacing'
              ? LINE_HEIGHT_STEPS.map((step) => {
                  const active =
                    Math.abs((content.lineHeightMultiplier ?? 1.28) - step.value) <
                    0.05;
                  return (
                    <Pressable
                      key={step.label}
                      onPress={() =>
                        onUpdateContent({ lineHeightMultiplier: step.value })
                      }
                      style={[styles.subChip, active && styles.subChipActive]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          active && styles.subChipTextActive,
                        ]}
                      >
                        {step.label}
                      </Text>
                    </Pressable>
                  );
                })
              : null}
          </ScrollView>
        </View>
      ) : null}

      {/* Main horizontal formatting bar */}
      <View style={[styles.bar, isKeyboardOpen && styles.barKeyboardAttached]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.barContent}
        >
          {/* Font family */}
          <Pressable
            onPress={() => toggleSubPicker('font')}
            style={[
              styles.toolBtn,
              subPicker === 'font' && styles.toolBtnActive,
            ]}
          >
            <Text style={styles.aaText}>Aa</Text>
          </Pressable>

          {/* Font size */}
          <Pressable
            onPress={() => toggleSubPicker('size')}
            style={[
              styles.toolBtn,
              subPicker === 'size' && styles.toolBtnActive,
            ]}
          >
            <Text style={styles.sizeValueText}>
              {Math.round(content.fontSize)}
            </Text>
          </Pressable>

          {/* Text color dot */}
          <Pressable
            onPress={() => toggleSubPicker('color')}
            style={[
              styles.toolBtn,
              subPicker === 'color' && styles.toolBtnActive,
            ]}
          >
            <View
              style={[
                styles.colorIndicator,
                { backgroundColor: content.color },
              ]}
            />
          </Pressable>

          {/* Bold */}
          <Pressable
            onPress={() => onUpdateContent({ bold: !content.bold })}
            style={[styles.toolBtn, content.bold && styles.toolBtnActive]}
          >
            <Text
              style={[
                styles.formatChar,
                { fontWeight: '800' },
                content.bold && styles.formatCharActive,
              ]}
            >
              B
            </Text>
          </Pressable>

          {/* Italic */}
          <Pressable
            onPress={() => onUpdateContent({ italic: !content.italic })}
            style={[styles.toolBtn, content.italic && styles.toolBtnActive]}
          >
            <Text
              style={[
                styles.formatChar,
                { fontStyle: 'italic' },
                content.italic && styles.formatCharActive,
              ]}
            >
              I
            </Text>
          </Pressable>

          {/* Underline */}
          <Pressable
            onPress={() => onUpdateContent({ underline: !content.underline })}
            style={[styles.toolBtn, content.underline && styles.toolBtnActive]}
          >
            <Text
              style={[
                styles.formatChar,
                { textDecorationLine: 'underline' },
                content.underline && styles.formatCharActive,
              ]}
            >
              U
            </Text>
          </Pressable>

          {/* Strikethrough / text decoration */}
          <Pressable
            onPress={() =>
              onUpdateContent({ strikethrough: !content.strikethrough })
            }
            style={[
              styles.toolBtn,
              content.strikethrough && styles.toolBtnActive,
            ]}
          >
            <Text
              style={[
                styles.formatChar,
                { textDecorationLine: 'line-through' },
                content.strikethrough && styles.formatCharActive,
              ]}
            >
              S
            </Text>
          </Pressable>

          {/* Highlight color */}
          <Pressable
            onPress={() => toggleSubPicker('highlight')}
            style={[
              styles.toolBtn,
              (Boolean(content.highlightColor) || subPicker === 'highlight') &&
                styles.toolBtnActive,
            ]}
          >
            <View
              style={[
                styles.highlightBadge,
                {
                  backgroundColor: content.highlightColor ?? '#FFF2A6',
                },
              ]}
            >
              <Text style={styles.highlightChar}>T</Text>
            </View>
          </Pressable>

          {/* Alignment */}
          <Pressable onPress={handleCycleAlign} style={styles.toolBtn}>
            <Ionicons
              name={alignIcon}
              size={18}
              color={DIARY_THEME.inkPrimary}
            />
          </Pressable>

          {/* Bullet list */}
          <Pressable
            onPress={() =>
              onUpdateContent({
                listMode: content.listMode === 'bullet' ? 'none' : 'bullet',
              })
            }
            style={[
              styles.toolBtn,
              content.listMode === 'bullet' && styles.toolBtnActive,
            ]}
          >
            <Ionicons
              name="list-outline"
              size={18}
              color={
                content.listMode === 'bullet'
                  ? DIARY_THEME.accentTerracotta
                  : DIARY_THEME.inkPrimary
              }
            />
          </Pressable>

          {/* Line spacing */}
          <Pressable
            onPress={() => toggleSubPicker('spacing')}
            style={[
              styles.toolBtn,
              subPicker === 'spacing' && styles.toolBtnActive,
            ]}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={17}
              color={DIARY_THEME.inkPrimary}
            />
          </Pressable>
        </ScrollView>

        {/* Edit / Done pill */}
        <Pressable
          onPress={isEditingText ? onDoneEditing : onStartEditing}
          style={styles.actionPill}
        >
          <Text style={styles.actionPillText}>
            {isEditingText ? 'Done' : 'Type'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  subStrip: {
    marginHorizontal: 14,
    marginBottom: 6,
    backgroundColor: '#FFFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    paddingVertical: 8,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  subStripContent: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  subChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  sizeChip: {
    minWidth: 38,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  subChipActive: {
    backgroundColor: DIARY_THEME.accentTerracotta,
  },
  subChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  subChipTextActive: {
    color: '#FFFDF8',
  },
  swatchCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: DIARY_THEME.borderStrong,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swatchActive: {
    borderWidth: 3,
    borderColor: DIARY_THEME.accentTerracotta,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 8,
    paddingLeft: 8,
    paddingRight: 8,
    paddingVertical: 6,
    backgroundColor: '#FFFDF9',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  barKeyboardAttached: {
    marginHorizontal: 0,
    marginBottom: 0,
    borderRadius: 0,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomWidth: 0,
  },
  barContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 8,
  },
  toolBtn: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 7,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolBtnActive: {
    backgroundColor: DIARY_THEME.bgSoft,
  },
  aaText: {
    fontSize: 15,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  sizeValueText: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  colorIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: DIARY_THEME.borderStrong,
  },
  formatChar: {
    fontSize: 16,
    color: DIARY_THEME.inkPrimary,
  },
  formatCharActive: {
    color: DIARY_THEME.accentTerracotta,
  },
  highlightBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  highlightChar: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  actionPill: {
    backgroundColor: DIARY_THEME.accentTerracotta,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginLeft: 4,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFDF8',
  },
});
