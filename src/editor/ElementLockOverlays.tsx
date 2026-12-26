import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { PageObject } from '@/document/types';
import { LockWarningBanner } from '@/hooks/useElementLocks';
import { ElementLockInfo, ElementLocksMap } from '@/services/elementLockService';
import { DIARY_THEME } from '@/theme/diaryTheme';

interface ElementLockIndicatorsProps {
  objects: PageObject[];
  scale: number;
  elementLocks: ElementLocksMap;
  currentUserId: string;
  heldElementId: string | null;
}

function LockUserAvatar({
  username,
  avatarUrl,
  size = 16,
}: {
  username: string;
  avatarUrl?: string;
  size?: number;
}) {
  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#E6D8CC',
        }}
        resizeMode="cover"
      />
    );
  }
  const initial = (username || 'C').slice(0, 1).toUpperCase();
  return (
    <View
      style={[
        styles.avatarFallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.avatarInitial, { fontSize: Math.max(8, size * 0.56) }]}>
        {initial}
      </Text>
    </View>
  );
}

export const ElementLockIndicators = React.memo(function ElementLockIndicators({
  objects,
  scale,
  elementLocks,
  currentUserId,
  heldElementId,
}: ElementLockIndicatorsProps) {
  const lockedEntries = useMemo(() => {
    const result: { obj: PageObject; lock: ElementLockInfo; isMine: boolean }[] = [];
    for (const obj of objects) {
      const lock = elementLocks[obj.id];
      if (!lock) continue;
      const isMine = lock.userId === currentUserId || heldElementId === obj.id;
      result.push({ obj, lock, isMine });
    }
    return result;
  }, [currentUserId, elementLocks, heldElementId, objects]);

  if (lockedEntries.length === 0) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {lockedEntries.map(({ obj, lock, isMine }) => {
        const w = Math.max(24, obj.dimensions.width * scale);
        const h = Math.max(24, obj.dimensions.height * scale);
        const left = obj.position.x * scale - w / 2;
        const top = obj.position.y * scale - h / 2;

        if (isMine) {
          return (
            <View
              key={`lock-mine-${obj.id}`}
              style={[
                styles.mineBadgeAnchor,
                {
                  left,
                  top: top + h + 6,
                  width: Math.max(w, 112),
                },
              ]}
            >
              <View style={styles.minePill}>
                <Ionicons name="create-outline" size={11} color="#FFFDF8" />
                <Text numberOfLines={1} style={styles.minePillText}>
                  You are editing
                </Text>
              </View>
            </View>
          );
        }

        return (
          <View
            key={`lock-other-${obj.id}`}
            style={[
              styles.otherLockBox,
              {
                left,
                top,
                width: w,
                height: h,
                transform: [{ rotate: `${obj.rotation}rad` }],
              },
            ]}
          >
            <View style={styles.otherFrame} />
            <View style={styles.otherBadgeWrap}>
              <View style={styles.otherPill}>
                <LockUserAvatar
                  username={lock.username}
                  avatarUrl={lock.avatarUrl}
                  size={15}
                />
                <Ionicons name="lock-closed" size={10} color="#FFFDF8" />
                <Text numberOfLines={1} style={styles.otherPillText}>
                  {lock.username}
                </Text>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
});

export function ElementLockToast({
  warning,
  onDismiss,
}: {
  warning: LockWarningBanner | null;
  onDismiss: () => void;
}) {
  if (!warning) return null;

  return (
    <View pointerEvents="box-none" style={styles.toastHost}>
      <View style={styles.toastCard}>
        <View style={styles.toastIconWrap}>
          {warning.avatarUrl ? (
            <Image
              source={{ uri: warning.avatarUrl }}
              style={styles.toastAvatar}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.toastLockCircle}>
              <Ionicons name="lock-closed" size={15} color="#A65D43" />
            </View>
          )}
        </View>

        <View style={styles.toastBody}>
          <Text numberOfLines={1} style={styles.toastTitle}>
            {warning.title}
          </Text>
          <Text numberOfLines={2} style={styles.toastMessage}>
            {warning.message}
          </Text>
        </View>

        <Pressable
          onPress={onDismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Dismiss lock notification"
          style={styles.toastDismiss}
        >
          <Ionicons name="close" size={16} color={DIARY_THEME.inkMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  otherLockBox: {
    position: 'absolute',
  },
  otherFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(182, 92, 62, 0.72)',
    borderStyle: 'dashed',
    borderRadius: 6,
    backgroundColor: 'rgba(194, 109, 83, 0.04)',
  },
  otherBadgeWrap: {
    position: 'absolute',
    top: -24,
    left: 0,
    maxWidth: 170,
  },
  otherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(166, 93, 67, 0.94)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 248, 0.75)',
    shadowColor: '#3A281A',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 4,
  },
  otherPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFDF8',
    maxWidth: 112,
  },
  mineBadgeAnchor: {
    position: 'absolute',
    alignItems: 'center',
  },
  minePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(58, 47, 40, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    shadowColor: '#3A281A',
    shadowOpacity: 0.14,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  minePillText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFDF8',
  },
  avatarFallback: {
    backgroundColor: '#FFFDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontWeight: '800',
    color: '#A65D43',
  },
  toastHost: {
    position: 'absolute',
    top: 8,
    left: 14,
    right: 14,
    zIndex: 80,
    alignItems: 'center',
  },
  toastCard: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E5BFA8',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#3A281A',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  toastIconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  toastAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E5BFA8',
    backgroundColor: '#F3E8DF',
  },
  toastLockCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FBEAE4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toastBody: {
    flex: 1,
  },
  toastTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
  },
  toastMessage: {
    fontSize: 11.5,
    color: DIARY_THEME.inkSecondary,
    marginTop: 1,
    lineHeight: 15,
  },
  toastDismiss: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
