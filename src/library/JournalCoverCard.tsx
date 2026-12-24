import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Journal } from '@/document/types';
import { JournalCoverArtwork } from '@/library/JournalCoverArtwork';
import { DIARY_THEME, getTextColorForBackground } from '@/theme/diaryTheme';

interface JournalCardProps {
  journal: Journal;
  onPress: () => void;
  onPressActions?: () => void;
}

const AVATAR_TONES = ['#F4B8CC', '#B8D4E8', '#C9DFBE', '#E9C9A2'];

function formatUpdatedLabel(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function JournalCard({
  journal,
  onPress,
  onPressActions,
}: JournalCardProps) {
  const titleColor = getTextColorForBackground(journal.coverColor);
  const pageCount = journal.pageIds.length;
  const collaborators = journal.collaborators ?? [];
  const isSharedWithMe = Boolean(journal.isSharedWithMe);
  const isOwnedShared =
    !isSharedWithMe &&
    (journal.visibility === 'shared' || collaborators.length > 0);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open journal ${journal.title}`}
      style={({ pressed }) => [styles.cardWrap, pressed && styles.cardPressed]}
    >
      <View style={styles.coverShadow}>
        <JournalCoverArtwork
          coverId={journal.coverId}
          coverType={journal.coverType}
          coverImageUri={journal.coverImageUri}
          coverColor={journal.coverColor}
          style={styles.cover}
        >

          {/* Tactile spine / binding styling based on cover style */}
          {journal.coverStyle === 'linen' ? (
            <View style={styles.spiralColumn} pointerEvents="none">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((ring) => (
                <View
                  key={ring}
                  style={[styles.spiralRing, { borderColor: journal.accentColor }]}
                />
              ))}
            </View>
          ) : (
            <View
              style={[styles.spine, { backgroundColor: journal.accentColor }]}
            />
          )}

          {/* Top row: Shared / Private badge & Subtle cover emblem */}
          <View style={styles.topRow}>
            <View style={[styles.statusPill, (isSharedWithMe || isOwnedShared) && styles.sharedPill]}>
              <Ionicons
                name={
                  isSharedWithMe || isOwnedShared
                    ? 'people-outline'
                    : 'lock-closed-outline'
                }
                size={11}
                color={DIARY_THEME.inkPrimary}
              />
              <Text numberOfLines={1} style={styles.statusText}>
                {isSharedWithMe
                  ? journal.sharedBy?.name ?? journal.ownerName ?? 'Shared'
                  : isOwnedShared
                    ? collaborators.length > 0
                      ? `${collaborators.length + 1} members`
                      : 'Shared'
                    : 'Private'}
              </Text>
            </View>
          </View>

          {/* Subtle center cover plate & ribbon clasp */}
          <View style={styles.centerPlate}>
            <View style={styles.coverTag}>
              <Text numberOfLines={2} style={styles.coverTagTitle}>
                {journal.title}
              </Text>
            </View>
            {journal.coverStyle === 'pastel' ? (
              <View
                style={[styles.claspPill, { backgroundColor: journal.accentColor }]}
              >
                <View style={styles.claspSnap} />
              </View>
            ) : null}
          </View>

          {/* Bottom cover row: Collaborator avatars & three-dot/chevron action trigger */}
          <View style={styles.bottomCoverRow}>
            <View style={styles.avatarRow}>
              {collaborators.slice(0, 3).map((person, index) => {
                const initials = person.name.trim().slice(0, 1).toUpperCase() || '?';
                if (person.avatarUrl) {
                  return (
                    <Image
                      key={person.id}
                      source={{ uri: person.avatarUrl }}
                      style={[
                        styles.avatarDot,
                        { marginLeft: index === 0 ? 0 : -6 },
                      ]}
                    />
                  );
                }
                return (
                  <View
                    key={person.id}
                    style={[
                      styles.avatarDot,
                      {
                        backgroundColor:
                          person.avatarColor ??
                          AVATAR_TONES[index % AVATAR_TONES.length],
                        marginLeft: index === 0 ? 0 : -6,
                      },
                    ]}
                  >
                    <Text style={styles.avatarInitial}>{initials}</Text>
                  </View>
                );
              })}
              {collaborators.length > 3 ? (
                <View style={[styles.avatarDot, styles.avatarMore]}>
                  <Text style={styles.avatarInitial}>
                    +{collaborators.length - 3}
                  </Text>
                </View>
              ) : null}
            </View>

            {onPressActions ? (
              <Pressable
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Actions for ${journal.title}`}
                onPress={(e) => {
                  e.stopPropagation();
                  onPressActions();
                }}
                style={styles.actionCircleBtn}
              >
                <Ionicons name="ellipsis-horizontal" size={14} color={DIARY_THEME.inkPrimary} />
              </Pressable>
            ) : (
              <View />
            )}
          </View>

          {/* Subtle stitched frame border */}
          <View
            pointerEvents="none"
            style={[
              styles.innerStitch,
              { borderColor: titleColor, opacity: 0.14 },
            ]}
          />
        </JournalCoverArtwork>
      </View>

      {/* Journal title & type rendered cleanly below cover */}
      <View style={styles.captionBlock}>
        <Text numberOfLines={1} style={styles.belowTitle}>
          {journal.title}
        </Text>
        <Text numberOfLines={1} style={styles.belowMeta}>
          {isSharedWithMe
            ? `by ${journal.ownerName ?? journal.sharedBy?.name ?? 'Friend'} • ${formatUpdatedLabel(journal.updatedAt)}`
            : `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} • ${formatUpdatedLabel(journal.updatedAt)}`}
        </Text>
      </View>
    </Pressable>
  );
}

export { JournalCard as JournalCoverCard };

const styles = StyleSheet.create({
  cardWrap: {
    flex: 1,
  },
  cardPressed: {
    transform: [{ scale: 0.975 }],
    opacity: 0.94,
  },
  coverShadow: {
    width: '100%',
    aspectRatio: 0.72,
    borderRadius: 16,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  cover: {
    flex: 1,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    paddingLeft: 18,
    paddingRight: 10,
    paddingVertical: 10,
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
    width: 11,
    opacity: 0.9,
  },
  spiralColumn: {
    position: 'absolute',
    left: 3,
    top: 14,
    bottom: 14,
    justifyContent: 'space-between',
  },
  spiralRing: {
    width: 11,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.5,
    backgroundColor: '#FFFDF8',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '88%',
    backgroundColor: 'rgba(255, 253, 248, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sharedPill: {
    backgroundColor: 'rgba(252, 233, 223, 0.94)',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  centerPlate: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  coverTag: {
    backgroundColor: 'rgba(255, 253, 248, 0.88)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '94%',
    shadowColor: '#3A281A',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  coverTagTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  claspPill: {
    alignSelf: 'flex-end',
    marginRight: -10,
    width: 30,
    height: 16,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    justifyContent: 'center',
    paddingLeft: 5,
  },
  claspSnap: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  bottomCoverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMore: {
    backgroundColor: '#E5DDD3',
    marginLeft: -6,
  },
  avatarInitial: {
    fontSize: 9,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  actionCircleBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 253, 248, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3A281A',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  innerStitch: {
    position: 'absolute',
    top: 7,
    bottom: 7,
    right: 7,
    left: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
  },
  captionBlock: {
    height: 44,
    paddingTop: 7,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  belowTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
    textAlign: 'center',
  },
  belowMeta: {
    fontSize: 11,
    color: '#9C8E82',
    marginTop: 2,
    textAlign: 'center',
  },
});
