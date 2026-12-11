import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DIARY_THEME, getTextColorForBackground } from '@/theme/diaryTheme';

interface CustomColorPickerModalProps {
  visible: boolean;
  initialColor: string;
  recentCustomColors: string[];
  onClose: () => void;
  onSelectColor: (hex: string) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const val = clamp(v, 0, 100) / 100;
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hue < 60) {
    rPrime = c;
    gPrime = x;
  } else if (hue < 120) {
    rPrime = x;
    gPrime = c;
  } else if (hue < 180) {
    gPrime = c;
    bPrime = x;
  } else if (hue < 240) {
    gPrime = x;
    bPrime = c;
  } else if (hue < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(rPrime)}${toHex(gPrime)}${toHex(bPrime)}`;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { h: 270, s: 78, v: 92 };
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (delta / max) * 100;
  const v = max * 100;
  return { h: Math.round(h), s: Math.round(s), v: Math.round(v) };
}

const HUE_STOPS = [
  '#FF0000',
  '#FF8000',
  '#FFFF00',
  '#80FF00',
  '#00FF00',
  '#00FF80',
  '#00FFFF',
  '#0080FF',
  '#0000FF',
  '#8000FF',
  '#FF00FF',
  '#FF0080',
  '#FF0000',
];

const CURATED_EXTRA_SWATCHES = [
  '#E11D48',
  '#FB7185',
  '#A855F7',
  '#6366F1',
  '#0EA5E9',
  '#14B8A6',
  '#84CC16',
  '#EAB308',
  '#F59E0B',
  '#78350F',
  '#64748B',
  '#0F172A',
];

interface SliderBarProps {
  label: string;
  value: number;
  max: number;
  suffix?: string;
  trackColors: string[];
  thumbColor: string;
  onChange: (nextValue: number) => void;
}

function SliderBar({
  label,
  value,
  max,
  suffix = '%',
  trackColors,
  thumbColor,
  onChange,
}: SliderBarProps) {
  const [barWidth, setBarWidth] = useState(240);

  const updateFromLocation = (locationX: number) => {
    if (barWidth <= 0) return;
    const ratio = clamp(locationX / barWidth, 0, 1);
    onChange(Math.round(ratio * max));
  };

  const ratio = clamp(value / max, 0, 1);

  return (
    <View style={styles.sliderBlock}>
      <View style={styles.sliderHeader}>
        <Text style={styles.sliderLabel}>{label}</Text>
        <Text style={styles.sliderValue}>
          {value}
          {suffix}
        </Text>
      </View>
      <View
        style={styles.sliderTrack}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => updateFromLocation(e.nativeEvent.locationX)}
        onResponderMove={(e) => updateFromLocation(e.nativeEvent.locationX)}
      >
        <View style={styles.sliderSegments}>
          {trackColors.map((segmentColor, index) => (
            <View
              key={`${segmentColor}-${index}`}
              style={[styles.sliderSegment, { backgroundColor: segmentColor }]}
            />
          ))}
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.sliderThumb,
            {
              left: clamp(ratio * barWidth - 11, 0, Math.max(0, barWidth - 22)),
              backgroundColor: thumbColor,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function CustomColorPickerModal({
  visible,
  initialColor,
  recentCustomColors,
  onClose,
  onSelectColor,
}: CustomColorPickerModalProps) {
  const [hsv, setHsv] = useState(() => hexToHsv(initialColor));
  const [hexInput, setHexInput] = useState(initialColor.toUpperCase());

  const syncFromInitialColor = () => {
    setHsv(hexToHsv(initialColor));
    setHexInput(initialColor.toUpperCase());
  };

  const previewHex = hsvToHex(hsv.h, hsv.s, hsv.v);
  const pureHueHex = hsvToHex(hsv.h, 100, 100);
  const previewContrast = getTextColorForBackground(previewHex);

  const handleHsvChange = (next: { h: number; s: number; v: number }) => {
    setHsv(next);
    setHexInput(hsvToHex(next.h, next.s, next.v));
  };

  const handleHexChange = (text: string) => {
    const cleaned = text.startsWith('#') ? text : `#${text}`;
    setHexInput(cleaned.toUpperCase());
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
      setHsv(hexToHsv(cleaned));
    }
  };

  const handleApply = () => {
    const valid = /^#[0-9a-fA-F]{6}$/.test(hexInput) ? hexInput : previewHex;
    onSelectColor(valid.toUpperCase());
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onShow={syncFromInitialColor}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>Custom Ink Color</Text>
            <Pressable hitSlop={10} onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color={DIARY_THEME.inkPrimary} />
            </Pressable>
          </View>

          <View style={styles.previewRow}>
            <View style={[styles.previewCircle, { backgroundColor: previewHex }]}>
              <Text style={[styles.previewTag, { color: previewContrast }]}>Ink</Text>
            </View>
            <View style={styles.hexBox}>
              <Text style={styles.hexLabel}>Hex Code</Text>
              <TextInput
                value={hexInput}
                onChangeText={handleHexChange}
                maxLength={7}
                autoCapitalize="characters"
                autoCorrect={false}
                style={styles.hexInput}
                placeholder="#9333EA"
                placeholderTextColor={DIARY_THEME.inkMuted}
              />
            </View>
          </View>

          <SliderBar
            label="Hue"
            value={hsv.h}
            max={360}
            suffix="°"
            trackColors={HUE_STOPS}
            thumbColor={pureHueHex}
            onChange={(h) => handleHsvChange({ ...hsv, h })}
          />

          <SliderBar
            label="Saturation"
            value={hsv.s}
            max={100}
            trackColors={[
              hsvToHex(hsv.h, 0, hsv.v),
              hsvToHex(hsv.h, 33, hsv.v),
              hsvToHex(hsv.h, 66, hsv.v),
              hsvToHex(hsv.h, 100, hsv.v),
            ]}
            thumbColor={previewHex}
            onChange={(s) => handleHsvChange({ ...hsv, s })}
          />

          <SliderBar
            label="Brightness"
            value={hsv.v}
            max={100}
            trackColors={[
              '#141414',
              hsvToHex(hsv.h, hsv.s, 35),
              hsvToHex(hsv.h, hsv.s, 70),
              hsvToHex(hsv.h, hsv.s, 100),
            ]}
            thumbColor={previewHex}
            onChange={(v) => handleHsvChange({ ...hsv, v })}
          />

          {recentCustomColors.length > 0 && (
            <View style={styles.swatchSection}>
              <Text style={styles.sectionLabel}>Recent Custom Colors</Text>
              <View style={styles.swatchGrid}>
                {recentCustomColors.map((hex) => (
                  <Pressable
                    key={`recent-${hex}`}
                    onPress={() => handleHsvChange(hexToHsv(hex))}
                    style={[
                      styles.miniSwatch,
                      { backgroundColor: hex },
                      previewHex === hex && styles.miniSwatchActive,
                    ]}
                  />
                ))}
              </View>
            </View>
          )}

          <View style={styles.swatchSection}>
            <Text style={styles.sectionLabel}>Studio Palette</Text>
            <View style={styles.swatchGrid}>
              {CURATED_EXTRA_SWATCHES.map((hex) => (
                <Pressable
                  key={`extra-${hex}`}
                  onPress={() => handleHsvChange(hexToHsv(hex))}
                  style={[
                    styles.miniSwatch,
                    { backgroundColor: hex },
                    previewHex === hex && styles.miniSwatchActive,
                  ]}
                />
              ))}
            </View>
          </View>

          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.applyBtn} onPress={handleApply}>
              <Text style={styles.applyText}>Use Color</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 28, 20, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 370,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#ECE6DF',
    shadowColor: '#2B1F16',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4F1ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  previewCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: '#E5DDD3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTag: {
    fontSize: 12,
    fontWeight: '700',
  },
  hexBox: {
    flex: 1,
    gap: 4,
  },
  hexLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  hexInput: {
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0D6CA',
    backgroundColor: '#FAF7F2',
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  sliderBlock: {
    gap: 6,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  sliderValue: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  sliderTrack: {
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    overflow: 'visible',
  },
  sliderSegments: {
    height: 14,
    borderRadius: 7,
    flexDirection: 'row',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  sliderSegment: {
    flex: 1,
    height: '100%',
  },
  sliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  swatchSection: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  miniSwatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  miniSwatchActive: {
    borderWidth: 2.5,
    borderColor: '#1F1F1F',
    transform: [{ scale: 1.1 }],
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 2,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#F3EFEA',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: DIARY_THEME.inkSecondary,
  },
  applyBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#EC4899',
  },
  applyText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
