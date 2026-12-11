import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface DrawingActionsProps {
  canUndo: boolean;
  canRedo: boolean;
  hasDrawings: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClearDrawings: () => void;
}

export function DrawingActions({
  canUndo,
  canRedo,
  hasDrawings,
  onUndo,
  onRedo,
  onClearDrawings,
}: DrawingActionsProps) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onUndo}
        disabled={!canUndo}
        accessibilityRole="button"
        accessibilityLabel="Undo stroke"
        style={[styles.iconBtn, !canUndo && styles.disabled]}
      >
        <Ionicons name="arrow-undo-outline" size={16} color="#475569" />
      </Pressable>
      <Pressable
        onPress={onRedo}
        disabled={!canRedo}
        accessibilityRole="button"
        accessibilityLabel="Redo stroke"
        style={[styles.iconBtn, !canRedo && styles.disabled]}
      >
        <Ionicons name="arrow-redo-outline" size={16} color="#475569" />
      </Pressable>
      <Pressable
        onPress={onClearDrawings}
        disabled={!hasDrawings}
        accessibilityRole="button"
        accessibilityLabel="Clear drawings"
        style={[styles.clearBtn, !hasDrawings && styles.disabled]}
      >
        <Ionicons name="trash-outline" size={14} color="#BE185D" />
        <Text style={styles.clearText}>Clear</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FDF2F8',
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  clearText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#BE185D',
  },
  disabled: {
    opacity: 0.38,
  },
});
