import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  INK_COLOR_PALETTE,
  TEXT_FONT_OPTIONS,
  TEXT_FONT_SIZES,
  TEXT_HIGHLIGHT_PALETTE,
} from '@/document/constants';
import { TextFontCategory, TextObjectContent } from '@/document/types';
import {
  DEFAULT_TEXT_FONT_ID,
  FONT_CATEGORY_OPTIONS,
  getTextFontDefinition,
  resolveNativeFontStyleProps,
} from '@/fonts/fontRegistry';
import { DIARY_THEME } from '@/theme/diaryTheme';

type SubPickerKind = 'none' | 'font' | 'size' | 'color' | 'highlight' | 'spacing';

interface TextFormattingToolbarProps {
  content: TextObjectContent;
  isKeyboardOpen: boolean;
  isEditingText: boolean;
  onUpdateContent: (patch: Partial<TextObjectContent>) => void;
  onStartEditing: () => void;
  onDoneEditing: () => void;
  onPreserveFocus?: () => void;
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
  onPreserveFocus,
}: TextFormattingToolbarProps) {
  const [subPicker, setSubPicker] = useState<SubPickerKind>('none');
  const [fontCategory, setFontCategory] = useState<'all' | TextFontCategory>('all');
  const [fontSearchOpen, setFontSearchOpen] = useState(false);
  const [fontSearchQuery, setFontSearchQuery] = useState('');

  const activeFontDef = useMemo(
    () => getTextFontDefinition(content.fontId),
    [content.fontId]
  );

  const filteredFonts = useMemo(() => {
    const query = fontSearchQuery.trim().toLowerCase();
    return TEXT_FONT_OPTIONS.filter((font) => {
      if (fontCategory !== 'all' && font.category !== fontCategory) {
        return false;
      }
      if (!query) return true;
      return (
        font.label.toLowerCase().includes(query) ||
        font.previewText.toLowerCase().includes(query)
      );
    });
  }, [fontCategory, fontSearchQuery]);

  function preventFocusLoss(e?: GestureResponderEvent) {
    if (Platform.OS === 'web' && e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
  }

  function applyFormat(patch: Partial<TextObjectContent>) {
    onUpdateContent(patch);
    if (isEditingText) {
      onPreserveFocus?.();
    }
  }

  function toggleSubPicker(kind: SubPickerKind) {
    setSubPicker((prev) => {
      const next = prev === kind ? 'none' : kind;
      if (next !== 'font') {
        setFontSearchOpen(false);
        setFontSearchQuery('');
      }
      return next;
    });
    if (isEditingText) {
      onPreserveFocus?.();
    }
  }

  function handleCycleAlign() {
    const idx = ALIGN_CYCLE.indexOf(content.align);
    const next = ALIGN_CYCLE[(idx + 1) % ALIGN_CYCLE.length];
    applyFormat({ align: next });
  }

  const alignIcon =
    content.align === 'center'
      ? 'reorder-two-outline'
      : content.align === 'right'
        ? 'menu-outline'
        : 'reorder-three-outline';

  const isDefaultFont = activeFontDef.id === DEFAULT_TEXT_FONT_ID;

  return (
    <View style={styles.wrapper}>
      {/* Inline popover strip above toolbar (keeps keyboard open) */}
      {subPicker !== 'none' ? (
        <View style={styles.subStrip}>
          {subPicker === 'font' ? (
            <View style={styles.fontPickerWrap}>
              {/* Compact controls: Search toggle/input + Category filter pills + Default/Reset */}
              <View style={styles.fontControlsRow}>
                {fontSearchOpen ? (
                  <View style={styles.fontSearchBox}>
                    <Ionicons
                      name="search-outline"
                      size={14}
                      color={DIARY_THEME.inkMuted}
                    />
                    <TextInput
                      value={fontSearchQuery}
                      onChangeText={setFontSearchQuery}
                      placeholder="Search fonts..."
                      placeholderTextColor={DIARY_THEME.inkMuted}
                      autoFocus
                      returnKeyType="search"
                      style={styles.fontSearchInput}
                    />
                    <Pressable
                      onPressIn={preventFocusLoss}
                      onPress={() => {
                        setFontSearchQuery('');
                        setFontSearchOpen(false);
                        if (isEditingText) onPreserveFocus?.();
                      }}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel="Close font search"
                    >
                      <Ionicons
                        name="close-circle"
                        size={16}
                        color={DIARY_THEME.inkMuted}
                      />
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Pressable
                      onPressIn={preventFocusLoss}
                      onPress={() => setFontSearchOpen(true)}
                      accessibilityRole="button"
                      accessibilityLabel="Search fonts"
                      style={styles.fontIconBtn}
                    >
                      <Ionicons
                        name="search-outline"
                        size={15}
                        color={DIARY_THEME.inkPrimary}
                      />
                    </Pressable>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="always"
                      contentContainerStyle={styles.categoryRow}
                    >
                      {FONT_CATEGORY_OPTIONS.map((cat) => {
                        const catActive = fontCategory === cat.id;
                        return (
                          <Pressable
                            key={cat.id}
                            onPressIn={preventFocusLoss}
                            onPress={() => {
                              setFontCategory(cat.id);
                              if (isEditingText) onPreserveFocus?.();
                            }}
                            accessibilityRole="button"
                            accessibilityState={{ selected: catActive }}
                            style={[
                              styles.categoryPill,
                              catActive && styles.categoryPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.categoryPillText,
                                catActive && styles.categoryPillTextActive,
                              ]}
                            >
                              {cat.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    <Pressable
                      onPressIn={preventFocusLoss}
                      onPress={() => {
                        setFontCategory('all');
                        setFontSearchQuery('');
                        applyFormat({ fontId: DEFAULT_TEXT_FONT_ID });
                      }}
                      disabled={isDefaultFont}
                      accessibilityRole="button"
                      accessibilityLabel="Reset to default font"
                      style={[
                        styles.resetFontBtn,
                        isDefaultFont && styles.resetFontBtnDisabled,
                      ]}
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={13}
                        color={
                          isDefaultFont
                            ? DIARY_THEME.inkMuted
                            : DIARY_THEME.accentTerracotta
                        }
                      />
                      <Text
                        style={[
                          styles.resetFontText,
                          isDefaultFont && styles.resetFontTextDisabled,
                        ]}
                      >
                        Default
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>

              {/* Horizontal font chips rendered in each font's actual typography */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
                contentContainerStyle={styles.subStripContent}
              >
                {filteredFonts.length === 0 ? (
                  <Text style={styles.emptyFontsText}>
                    No fonts match &ldquo;{fontSearchQuery.trim()}&rdquo;
                  </Text>
                ) : (
                  filteredFonts.map((font) => {
                    const active = activeFontDef.id === font.id;
                    const previewStyle = resolveNativeFontStyleProps(font.id);
                    return (
                      <Pressable
                        key={font.id}
                        onPressIn={preventFocusLoss}
                        onPress={() => applyFormat({ fontId: font.id })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Font ${font.label}`}
                        style={[
                          styles.fontPreviewChip,
                          active && styles.subChipActive,
                        ]}
                      >
                        {active ? (
                          <Ionicons
                            name="checkmark"
                            size={13}
                            color="#FFFDF8"
                            style={styles.fontSelectedIcon}
                          />
                        ) : null}
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.fontPreviewChipText,
                            {
                              fontFamily: previewStyle.fontFamily,
                              fontWeight: previewStyle.fontWeight,
                              fontStyle: previewStyle.fontStyle,
                            },
                            active && styles.subChipTextActive,
                          ]}
                        >
                          {font.label}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.subStripContent}
            >
              {subPicker === 'size'
                ? TEXT_FONT_SIZES.map((sz) => {
                  const active = Math.round(content.fontSize) === sz;
                  return (
                    <Pressable
                      key={sz}
                      onPressIn={preventFocusLoss}
                      onPress={() => applyFormat({ fontSize: sz })}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Font size ${sz}`}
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
                      onPressIn={preventFocusLoss}
                      onPress={() => applyFormat({ color: hex })}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Text color ${hex}`}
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
                      onPressIn={preventFocusLoss}
                      onPress={() => applyFormat({ highlightColor: hex })}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={
                        hex ? `Highlight color ${hex}` : 'Remove highlight'
                      }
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
                      onPressIn={preventFocusLoss}
                      onPress={() =>
                        applyFormat({ lineHeightMultiplier: step.value })
                      }
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Line spacing ${step.label}`}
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
          )}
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
            onPressIn={preventFocusLoss}
            onPress={() => toggleSubPicker('font')}
            accessibilityRole="button"
            accessibilityState={{ selected: subPicker === 'font' }}
            accessibilityLabel="Font family"
            style={[
              styles.toolBtn,
              subPicker === 'font' && styles.toolBtnActive,
            ]}
          >
            <Text style={styles.aaText}>Aa</Text>
          </Pressable>

          {/* Font size */}
          <Pressable
            onPressIn={preventFocusLoss}
            onPress={() => toggleSubPicker('size')}
            accessibilityRole="button"
            accessibilityState={{ selected: subPicker === 'size' }}
            accessibilityLabel="Font size"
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
            onPressIn={preventFocusLoss}
            onPress={() => toggleSubPicker('color')}
            accessibilityRole="button"
            accessibilityState={{ selected: subPicker === 'color' }}
            accessibilityLabel="Text color"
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
            onPressIn={preventFocusLoss}
            onPress={() => applyFormat({ bold: !content.bold })}
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(content.bold) }}
            accessibilityLabel="Bold"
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
            onPressIn={preventFocusLoss}
            onPress={() => applyFormat({ italic: !content.italic })}
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(content.italic) }}
            accessibilityLabel="Italic"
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
            onPressIn={preventFocusLoss}
            onPress={() => applyFormat({ underline: !content.underline })}
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(content.underline) }}
            accessibilityLabel="Underline"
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
            onPressIn={preventFocusLoss}
            onPress={() =>
              applyFormat({ strikethrough: !content.strikethrough })
            }
            accessibilityRole="button"
            accessibilityState={{ selected: Boolean(content.strikethrough) }}
            accessibilityLabel="Strikethrough"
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
            onPressIn={preventFocusLoss}
            onPress={() => toggleSubPicker('highlight')}
            accessibilityRole="button"
            accessibilityState={{
              selected:
                Boolean(content.highlightColor) || subPicker === 'highlight',
            }}
            accessibilityLabel="Highlight color"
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
          <Pressable
            onPressIn={preventFocusLoss}
            onPress={handleCycleAlign}
            accessibilityRole="button"
            accessibilityLabel={`Text alignment: ${content.align}`}
            style={styles.toolBtn}
          >
            <Ionicons
              name={alignIcon}
              size={19}
              color={DIARY_THEME.inkPrimary}
            />
          </Pressable>

          {/* Bullet list */}
          <Pressable
            onPressIn={preventFocusLoss}
            onPress={() =>
              applyFormat({
                listMode: content.listMode === 'bullet' ? 'none' : 'bullet',
              })
            }
            accessibilityRole="button"
            accessibilityState={{ selected: content.listMode === 'bullet' }}
            accessibilityLabel="Bullet list"
            style={[
              styles.toolBtn,
              content.listMode === 'bullet' && styles.toolBtnActive,
            ]}
          >
            <Ionicons
              name="list-outline"
              size={19}
              color={
                content.listMode === 'bullet'
                  ? DIARY_THEME.accentTerracotta
                  : DIARY_THEME.inkPrimary
              }
            />
          </Pressable>

          {/* Line spacing */}
          <Pressable
            onPressIn={preventFocusLoss}
            onPress={() => toggleSubPicker('spacing')}
            accessibilityRole="button"
            accessibilityState={{ selected: subPicker === 'spacing' }}
            accessibilityLabel="Line spacing"
            style={[
              styles.toolBtn,
              subPicker === 'spacing' && styles.toolBtnActive,
            ]}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={18}
              color={DIARY_THEME.inkPrimary}
            />
          </Pressable>
        </ScrollView>

        {/* Edit / Done pill */}
        <Pressable
          onPressIn={preventFocusLoss}
          onPress={isEditingText ? onDoneEditing : onStartEditing}
          accessibilityRole="button"
          accessibilityLabel={isEditingText ? 'Done editing text' : 'Edit text'}
          style={styles.actionPill}
        >
          <Text style={styles.actionPillText}>
            {isEditingText ? 'Done' : 'Edit'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    zIndex: 60,
    elevation: 12,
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
    elevation: 6,
  },
  subStripContent: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  fontPickerWrap: {
    gap: 7,
  },
  fontControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  fontIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: DIARY_THEME.bgSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fontSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
  },
  fontSearchInput: {
    flex: 1,
    fontSize: 12,
    color: DIARY_THEME.inkPrimary,
    paddingVertical: 0,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 4,
  },
  categoryPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  categoryPillActive: {
    backgroundColor: DIARY_THEME.inkPrimary,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  categoryPillTextActive: {
    color: '#FFFDF8',
  },
  resetFontBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: DIARY_THEME.borderWarm,
    backgroundColor: '#FFFDF9',
  },
  resetFontBtnDisabled: {
    opacity: 0.45,
  },
  resetFontText: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.accentTerracotta,
  },
  resetFontTextDisabled: {
    color: DIARY_THEME.inkMuted,
  },
  fontPreviewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  fontSelectedIcon: {
    marginRight: 4,
  },
  fontPreviewChipText: {
    fontSize: 14,
    lineHeight: 20,
    color: DIARY_THEME.inkPrimary,
  },
  emptyFontsText: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  subChip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DIARY_THEME.bgSoft,
  },
  sizeChip: {
    minWidth: 40,
    minHeight: 34,
    justifyContent: 'center',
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
    width: 32,
    height: 32,
    borderRadius: 16,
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
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 8,
  },
  barKeyboardAttached: {
    marginHorizontal: 0,
    marginBottom: 0,
    borderRadius: 0,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  barContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 8,
  },
  toolBtn: {
    minWidth: 38,
    height: 38,
    paddingHorizontal: 8,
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
    width: 22,
    height: 22,
    borderRadius: 11,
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
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    marginLeft: 4,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFDF8',
  },
});
