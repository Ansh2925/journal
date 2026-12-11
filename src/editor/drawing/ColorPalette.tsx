import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DRAWING_COLOR_PRESETS } from '@/drawing/tools';

interface ColorPaletteProps {
  selectedColor: string;
  customColors: string[];
  onSelectColor: (hex: string) => void;
  onOpenCustomPicker: () => void;
}

export function ColorPalette({
  selectedColor,
  customColors,
  onSelectColor,
  onOpenCustomPicker,
}: ColorPaletteProps) {
  const normalizedSelected = selectedColor.toUpperCase();
  const presetSet = new Set(DRAWING_COLOR_PRESETS.map((c) => c.hex.toUpperCase()));
  const uniqueCustom = customColors
    .map((c) => c.toUpperCase())
    .filter((c, i, arr) => arr.indexOf(c) === i && !presetSet.has(c));

  const allSwatches = [
    ...DRAWING_COLOR_PRESETS.map((c) => ({ name: c.name, hex: c.hex.toUpperCase() })),
    ...uniqueCustom.map((hex) => ({ name: `Custom ${hex}`, hex })),
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {allSwatches.map((swatch) => {
          const isSelected = normalizedSelected === swatch.hex;
          const isWhite = swatch.hex === '#FFFFFF';
          return (
            <Pressable
              key={swatch.hex}
              onPress={() => onSelectColor(swatch.hex)}
              accessibilityRole="button"
              accessibilityLabel={`${swatch.name} color`}
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.swatchRing,
                isSelected && styles.swatchRingSelected,
              ]}
            >
              <View
                style={[
                  styles.swatchCircle,
                  { backgroundColor: swatch.hex },
                  isWhite && styles.whiteSwatchBorder,
                ]}
              />
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable
        onPress={onOpenCustomPicker}
        accessibilityRole="button"
        accessibilityLabel="Open custom color picker"
        style={styles.paletteButton}
      >
        <View style={styles.paletteRim}>
          <View style={[styles.paintDot, styles.dotPink]} />
          <View style={[styles.paintDot, styles.dotBlue]} />
          <View style={[styles.paintDot, styles.dotGreen]} />
          <Ionicons
            name="brush"
            size={15}
            color="#475569"
            style={styles.brushOverlay}
          />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  swatchRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchRingSelected: {
    borderColor: '#1F2937',
    transform: [{ scale: 1.08 }],
  },
  swatchCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  whiteSwatchBorder: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  paletteButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  paletteRim: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paintDot: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  dotPink: {
    top: 3,
    left: 4,
    backgroundColor: '#EC4899',
  },
  dotBlue: {
    top: 3,
    right: 4,
    backgroundColor: '#38BDF8',
  },
  dotGreen: {
    bottom: 3,
    left: 5,
    backgroundColor: '#84CC16',
  },
  brushOverlay: {
    transform: [{ rotate: '12deg' }],
  },
});
