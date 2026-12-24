import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface JoinJournalCardProps {
  onPress: () => void;
}

export function JoinJournalCard({ onPress }: JoinJournalCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Have an invitation code? Join a Journal"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.iconCircle}>
        <Ionicons name="key-outline" size={18} color="#C26D53" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.caption}>Have an invitation code?</Text>
        <Text style={styles.title}>Join a Journal</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#B58E76" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#ECE2D6',
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FCEEE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  caption: {
    fontSize: 11.5,
    color: DIARY_THEME.inkMuted,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    marginTop: 1,
  },
});
