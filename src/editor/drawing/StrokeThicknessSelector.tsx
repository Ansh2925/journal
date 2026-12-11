import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { STROKE_THICKNESS_PRESETS } from '@/drawing/tools';

interface StrokeThicknessSelectorProps {
  selectedWidth: number;
  onSelectWidth: (width: number) => void;
}

export function StrokeThicknessSelector({
  selectedWidth,
  onSelectWidth,
}: StrokeThicknessSelectorProps) {
  return (
    <View style={styles.row}>
      {STROKE_THICKNESS_PRESETS.map((preset, index) => {
        const isActive = Math.abs(selectedWidth - preset.width) < 0.5;
        const previewHeight = [1.5, 2.5, 3.5, 4.8, 6.2][index] ?? 3;
        return (
          <Pressable
            key={preset.id}
            onPress={() => onSelectWidth(preset.width)}
            accessibilityRole="button"
            accessibilityLabel={`${preset.label} stroke`}
            accessibilityState={{ selected: isActive }}
            style={[styles.outerRing, isActive && styles.outerRingActive]}
          >
            <View style={[styles.circle, isActive && styles.circleActive]}>
              <View
                style={[
                  styles.linePreview,
                  { height: previewHeight, borderRadius: previewHeight / 2 },
                ]}
              />
              {isActive && (
                <Ionicons
                  name="chevron-down"
                  size={10}
                  color="#E8A4BC"
                  style={styles.chevron}
                />
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  outerRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  outerRingActive: {
    borderColor: '#F3C2D3',
    backgroundColor: '#FFF5F8',
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EFEFEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F4CBD9',
  },
  linePreview: {
    width: 14,
    backgroundColor: '#767676',
  },
  chevron: {
    position: 'absolute',
    bottom: 1,
  },
});
