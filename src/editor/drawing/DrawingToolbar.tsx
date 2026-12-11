import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DrawingToolType, EraserMode } from '@/document/types';
import { getDrawingToolConfig } from '@/drawing/tools';
import { ColorPalette } from '@/editor/drawing/ColorPalette';
import { CustomColorPickerModal } from '@/editor/drawing/CustomColorPickerModal';
import { DrawingActions } from '@/editor/drawing/DrawingActions';
import { DrawingToolSelector } from '@/editor/drawing/DrawingToolSelector';
import { StrokeThicknessSelector } from '@/editor/drawing/StrokeThicknessSelector';

export interface DrawingToolbarProps {
  activeTool: DrawingToolType;
  isEraserActive: boolean;
  eraserMode: EraserMode;
  color: string;
  customColors: string[];
  strokeWidth: number;
  canUndo: boolean;
  canRedo: boolean;
  hasDrawings: boolean;
  onSelectTool: (tool: DrawingToolType) => void;
  onSelectEraser: () => void;
  onChangeEraserMode: (mode: EraserMode) => void;
  onSelectColor: (color: string) => void;
  onAddCustomColor: (color: string) => void;
  onSelectWidth: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearDrawings: () => void;
  onDone: () => void;
}

export function DrawingToolbar({
  activeTool,
  isEraserActive,
  eraserMode,
  color,
  customColors,
  strokeWidth,
  canUndo,
  canRedo,
  hasDrawings,
  onSelectTool,
  onSelectEraser,
  onChangeEraserMode,
  onSelectColor,
  onAddCustomColor,
  onSelectWidth,
  onUndo,
  onRedo,
  onClearDrawings,
  onDone,
}: DrawingToolbarProps) {
  const { width } = useWindowDimensions();
  const isCompactWidth = width < 480;
  const [pickerVisible, setPickerVisible] = useState(false);

  const activeToolLabel = isEraserActive
    ? `Eraser (${eraserMode})`
    : getDrawingToolConfig(activeTool).label;

  return (
    <View style={styles.sheet}>
      {/* Header row: active mode indicator + drawing actions */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel="Exit drawing mode"
          style={styles.activeModeBadge}
        >
          <Ionicons name="create-outline" size={20} color="#2B84EA" />
          <View style={styles.activeDot} />
          <Text style={styles.activeModeLabel}>{activeToolLabel}</Text>
          <View style={styles.doneChip}>
            <Text style={styles.doneChipText}>Done</Text>
          </View>
        </Pressable>

        <DrawingActions
          canUndo={canUndo}
          canRedo={canRedo}
          hasDrawings={hasDrawings}
          onUndo={onUndo}
          onRedo={onRedo}
          onClearDrawings={onClearDrawings}
        />
      </View>

      {/* Main controls */}
      <View
        style={[
          styles.controlsBody,
          isCompactWidth ? styles.controlsBodyStacked : styles.controlsBodySplit,
        ]}
      >
        <View style={isCompactWidth ? styles.fullRow : styles.toolsColumn}>
          <DrawingToolSelector
            activeTool={activeTool}
            isEraserActive={isEraserActive}
            eraserMode={eraserMode}
            activeColor={color}
            onSelectTool={onSelectTool}
            onSelectEraser={onSelectEraser}
            onChangeEraserMode={onChangeEraserMode}
          />
        </View>

        {!isCompactWidth && <View style={styles.verticalDivider} />}

        <View style={isCompactWidth ? styles.fullRow : styles.tuningColumn}>
          <StrokeThicknessSelector
            selectedWidth={strokeWidth}
            onSelectWidth={onSelectWidth}
          />
          <ColorPalette
            selectedColor={color}
            customColors={customColors}
            onSelectColor={onSelectColor}
            onOpenCustomPicker={() => setPickerVisible(true)}
          />
        </View>
      </View>

      <CustomColorPickerModal
        visible={pickerVisible}
        initialColor={color}
        recentCustomColors={customColors}
        onClose={() => setPickerVisible(false)}
        onSelectColor={(hex) => {
          onAddCustomColor(hex);
          onSelectColor(hex);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#EBE6E0',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
    shadowColor: '#2B1F16',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  activeModeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  activeModeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  doneChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9,
    backgroundColor: '#2B84EA',
  },
  doneChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  controlsBody: {
    gap: 10,
  },
  controlsBodySplit: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlsBodyStacked: {
    flexDirection: 'column',
  },
  toolsColumn: {
    flex: 1.05,
  },
  tuningColumn: {
    flex: 1,
    gap: 10,
    justifyContent: 'center',
  },
  fullRow: {
    width: '100%',
    gap: 8,
  },
  verticalDivider: {
    width: 1,
    height: 74,
    backgroundColor: '#EFECE7',
    marginHorizontal: 2,
  },
});
