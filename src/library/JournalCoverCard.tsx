import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Journal } from '@/document/types';
import { DIARY_THEME, getTextColorForBackground } from '@/theme/diaryTheme';

interface JournalCoverCardProps {
  journal: Journal;
  onPress: () => void;
  onPressSettings?: () => void;
}

function getCoverTextureLabel(style: Journal['coverStyle']): string {
  switch (style) {
    case 'linen':
      return 'Linen Cloth';
    case 'leather':
      return 'Soft Leather';
    case 'kraft':
      return 'Vintage Kraft';
    case 'pastel':
    default:
      return 'Pastel Hardcover';
  }
}

export function JournalCoverCard({
  journal,
  onPress,
  onPressSettings,
}: JournalCoverCardProps) {
  const titleColor = getTextColorForBackground(journal.coverColor);
  const pageCount = journal.pageIds.length;
  const formattedDate = new Date(journal.updatedAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.cardShadow,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.cover, { backgroundColor: journal.coverColor }]}>
        {/* Left book spine */}
        <View style={[styles.spine, { backgroundColor: journal.accentColor }]} />

        {/* Subtle elastic bookmark ribbon */}
        <View
          style={[
            styles.ribbon,
            { backgroundColor: journal.accentColor },
          ]}
        />

        {/* Cover top row */}
        <View style={styles.topRow}>
          <View style={styles.styleBadge}>
            <Text style={styles.styleBadgeText}>
              {getCoverTextureLabel(journal.coverStyle)}
            </Text>
          </View>

          {onPressSettings ? (
            <Pressable
              hitSlop={10}
              onPress={(e) => {
                e.stopPropagation();
                onPressSettings();
              }}
              style={styles.settingsButton}
            >
              <Ionicons name="ellipsis-horizontal" size={16} color={titleColor} />
            </Pressable>
          ) : null}
        </View>

        {/* Center journal label plate */}
        <View style={styles.labelPlate}>
          <Text
            numberOfLines={2}
            style={[styles.title, { color: titleColor }]}
          >
            {journal.title}
          </Text>
          {journal.subtitle ? (
            <Text
              numberOfLines={1}
              style={[styles.subtitle, { color: titleColor, opacity: 0.78 }]}
            >
              {journal.subtitle}
            </Text>
          ) : null}
        </View>

        {/* Bottom metadata */}
        <View style={styles.bottomRow}>
          <Text style={[styles.metaText, { color: titleColor, opacity: 0.8 }]}>
            {pageCount} {pageCount === 1 ? 'page' : 'pages'}
          </Text>
          <Text style={[styles.metaText, { color: titleColor, opacity: 0.7 }]}>
            {formattedDate}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardShadow: {
    flex: 1,
    borderRadius: 18,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.95,
  },
  cover: {
    height: 224,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    paddingLeft: 22,
    paddingRight: 14,
    paddingVertical: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.08)',
  },
  spine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 12,
    opacity: 0.85,
  },
  ribbon: {
    position: 'absolute',
    right: 22,
    top: 0,
    width: 10,
    height: 28,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    opacity: 0.9,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  styleBadge: {
    backgroundColor: 'rgba(255, 253, 248, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  styleBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  settingsButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  labelPlate: {
    paddingVertical: 8,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 24,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '500',
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.25)',
    paddingTop: 8,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
