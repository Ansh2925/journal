import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface NewJournalCardProps {
  onPress: () => void;
}

export function NewJournalCard({ onPress }: NewJournalCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="New Journal"
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed]}
    >
      <View style={styles.foldedSheet}>
        {/* Top-right folded corner geometry */}
        <View style={styles.cornerNotchMask} />
        <View style={styles.cornerFoldFlap} />

        {/* Centered pink notebook illustration */}
        <View style={styles.notebookGroup}>
          <View style={styles.notebookBody}>
            {/* Left binding spine & clasp */}
            <View style={styles.notebookSpine} />
            <View style={[styles.claspTab, styles.claspTop]} />
            <View style={[styles.claspTab, styles.claspBottom]} />

            {/* White circular + button */}
            <View style={styles.plusCircle}>
              <Ionicons name="add" size={20} color="#4A3F3A" />
            </View>
          </View>
          {/* Bookmark ribbon tail */}
          <View style={styles.ribbonTail} />
        </View>

        <Text style={styles.label}>New Journal</Text>
      </View>

      {/* Spacer matching JournalCard bottom caption height for clean grid alignment */}
      <View style={styles.captionSpacer} />
    </Pressable>
  );
}

const FOLD_SIZE = 24;

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  pressed: {
    transform: [{ scale: 0.975 }],
    opacity: 0.92,
  },
  foldedSheet: {
    width: '100%',
    aspectRatio: 0.72,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderTopRightRadius: 4,
    borderWidth: 1.2,
    borderColor: '#F4C6D7',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    overflow: 'hidden',
    shadowColor: '#3A281A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cornerNotchMask: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 0,
    height: 0,
    borderTopWidth: FOLD_SIZE,
    borderLeftWidth: FOLD_SIZE,
    borderTopColor: '#FBF8F5',
    borderLeftColor: 'transparent',
    zIndex: 2,
  },
  cornerFoldFlap: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 0,
    height: 0,
    borderBottomWidth: FOLD_SIZE - 1,
    borderRightWidth: FOLD_SIZE - 1,
    borderBottomColor: '#F7BDD2',
    borderRightColor: 'transparent',
    borderBottomLeftRadius: 6,
    zIndex: 3,
  },
  notebookGroup: {
    alignItems: 'center',
  },
  notebookBody: {
    width: 72,
    height: 86,
    borderRadius: 10,
    backgroundColor: '#FCE6EE',
    borderWidth: 1.2,
    borderColor: '#F4C3D5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 6,
  },
  notebookSpine: {
    position: 'absolute',
    left: 10,
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: '#F5C4D6',
  },
  claspTab: {
    position: 'absolute',
    left: -2,
    width: 11,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FCE6EE',
    borderWidth: 1,
    borderColor: '#F3C0D3',
  },
  claspTop: {
    top: 16,
  },
  claspBottom: {
    bottom: 16,
  },
  plusCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D98CA8',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  ribbonTail: {
    width: 10,
    height: 11,
    backgroundColor: '#F7D2DF',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: -1,
    marginRight: 20,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  captionSpacer: {
    height: 44,
  },
});
