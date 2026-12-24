import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface SharedJournalBadgeProps {
  label?: string;
  compact?: boolean;
  variant?: 'shared' | 'private' | 'viewer' | 'editor' | 'owner';
}

export function SharedJournalBadge({
  label,
  compact = false,
  variant = 'shared',
}: SharedJournalBadgeProps) {
  const iconName =
    variant === 'private'
      ? 'lock-closed-outline'
      : variant === 'viewer'
        ? 'eye-outline'
        : variant === 'editor'
          ? 'create-outline'
          : variant === 'owner'
            ? 'sparkles-outline'
            : 'people-outline';

  const resolvedLabel =
    label ??
    (variant === 'private'
      ? 'Private'
      : variant === 'viewer'
        ? 'View only'
        : variant === 'editor'
          ? 'Editor'
          : variant === 'owner'
            ? 'Owner'
            : 'Shared');

  const toneStyle =
    variant === 'viewer'
      ? styles.viewerTone
      : variant === 'owner'
        ? styles.ownerTone
        : variant === 'shared' || variant === 'editor'
          ? styles.sharedTone
          : styles.privateTone;

  return (
    <View style={[styles.badge, compact && styles.badgeCompact, toneStyle]}>
      <Ionicons
        name={iconName}
        size={compact ? 10 : 12}
        color={DIARY_THEME.inkPrimary}
      />
      <Text
        numberOfLines={1}
        style={[styles.text, compact && styles.textCompact]}
      >
        {resolvedLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeCompact: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    gap: 3,
  },
  sharedTone: {
    backgroundColor: '#FCE9DF',
    borderColor: '#E9C5B3',
  },
  ownerTone: {
    backgroundColor: '#FADCE7',
    borderColor: '#F3BFD3',
  },
  viewerTone: {
    backgroundColor: '#ECEEF3',
    borderColor: '#D6DBE5',
  },
  privateTone: {
    backgroundColor: 'rgba(255, 253, 248, 0.88)',
    borderColor: 'rgba(58, 40, 26, 0.08)',
  },
  text: {
    fontSize: 11.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  textCompact: {
    fontSize: 10,
  },
});
