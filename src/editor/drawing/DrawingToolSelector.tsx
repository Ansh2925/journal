import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DrawingToolType, EraserMode } from '@/document/types';
import { DRAWING_TOOLS } from '@/drawing/tools';
import { ToolIllustration } from '@/editor/drawing/ToolIllustration';

interface DrawingToolSelectorProps {
  activeTool: DrawingToolType;
  isEraserActive: boolean;
  eraserMode: EraserMode;
  activeColor: string;
  onSelectTool: (tool: DrawingToolType) => void;
  onSelectEraser: () => void;
  onChangeEraserMode: (mode: EraserMode) => void;
}

export function DrawingToolSelector({
  activeTool,
  isEraserActive,
  eraserMode,
  activeColor,
  onSelectTool,
  onSelectEraser,
  onChangeEraserMode,
}: DrawingToolSelectorProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.tray}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {DRAWING_TOOLS.map((toolCfg) => {
            const isSelected = !isEraserActive && activeTool === toolCfg.id;
            return (
              <Pressable
                key={toolCfg.id}
                onPress={() => onSelectTool(toolCfg.id)}
                accessibilityRole="button"
                accessibilityLabel={toolCfg.label}
                accessibilityState={{ selected: isSelected }}
                style={[styles.toolSlot, isSelected && styles.toolSlotActive]}
              >
                <ToolIllustration
                  tool={toolCfg.id}
                  color={activeColor}
                  active={isSelected}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.toolLabel, isSelected && styles.toolLabelActive]}
                >
                  {toolCfg.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Tactile yellow/pink eraser placed immediately beside the pen tray */}
      <View style={styles.eraserColumn}>
        <Pressable
          onPress={onSelectEraser}
          accessibilityRole="button"
          accessibilityLabel="Eraser"
          accessibilityState={{ selected: isEraserActive }}
          style={[styles.eraserBtn, isEraserActive && styles.eraserBtnActive]}
        >
          <ToolIllustration tool="eraser" color="#F472B6" active={isEraserActive} />
          <Text style={[styles.toolLabel, isEraserActive && styles.toolLabelActive]}>
            Eraser
          </Text>
        </Pressable>

        {isEraserActive && (
          <View style={styles.eraserModeRow}>
            <Pressable
              onPress={() => onChangeEraserMode('stroke')}
              style={[
                styles.modeChip,
                eraserMode === 'stroke' && styles.modeChipActive,
              ]}
            >
              <Text
                style={[
                  styles.modeChipText,
                  eraserMode === 'stroke' && styles.modeChipTextActive,
                ]}
              >
                Stroke
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onChangeEraserMode('pixel')}
              style={[
                styles.modeChip,
                eraserMode === 'pixel' && styles.modeChipActive,
              ]}
            >
              <Text
                style={[
                  styles.modeChipText,
                  eraserMode === 'pixel' && styles.modeChipTextActive,
                ]}
              >
                Pixel
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  tray: {
    flex: 1,
    backgroundColor: '#F7F8FA',
    borderRadius: 16,
    paddingTop: 10,
    paddingHorizontal: 6,
    paddingBottom: 6,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    overflow: 'hidden',
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingHorizontal: 4,
  },
  toolSlot: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 4,
    borderRadius: 10,
  },
  toolSlotActive: {
    backgroundColor: 'rgba(236, 72, 153, 0.08)',
  },
  toolLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  toolLabelActive: {
    color: '#BE185D',
    fontWeight: '700',
  },
  eraserColumn: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  eraserBtn: {
    width: 46,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 10,
    paddingBottom: 6,
    borderRadius: 12,
  },
  eraserBtnActive: {
    backgroundColor: '#FDF2F8',
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  eraserModeRow: {
    flexDirection: 'row',
    gap: 3,
  },
  modeChip: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  modeChipActive: {
    backgroundColor: '#EC4899',
  },
  modeChipText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#475569',
  },
  modeChipTextActive: {
    color: '#FFFFFF',
  },
});
