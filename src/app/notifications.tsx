import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InvitationMessageCard } from '@/collaboration/InvitationMessageCard';
import { AppNotification } from '@/document/types';
import { useJournalInvitations } from '@/hooks/useJournalInvitations';
import { useJournalNotifications } from '@/hooks/useJournalNotifications';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

function formatRelativeTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

function getNotificationIcon(
  type: AppNotification['type']
): keyof typeof Ionicons.glyphMap {
  switch (type) {
    case 'journal_invitation':
      return 'mail-unread-outline';
    case 'join_request':
      return 'key-outline';
    case 'invitation_accepted':
    case 'member_joined':
      return 'checkmark-circle-outline';
    case 'invitation_declined':
      return 'close-circle-outline';
    case 'member_removed':
      return 'person-remove-outline';
    case 'role_changed':
      return 'shield-outline';
    default:
      return 'notifications-outline';
  }
}

export default function NotificationsScreen() {
  const authUser = useAuthStore((s) => s.user);
  const userId = authUser?.id;
  const loadLibrary = useLibraryStore((s) => s.loadLibrary);

  const notifHook = useJournalNotifications(userId);
  const invHook = useJournalInvitations(userId, {
    onAccepted: () => {
      void loadLibrary();
      void notifHook.refresh();
    },
  });

  const handleRefresh = () => {
    void Promise.all([notifHook.refresh(), invHook.refresh()]);
  };

  const handleAccept = async (
    invitationId: string,
    approvedRole?: 'editor' | 'viewer'
  ) => {
    const ok = await invHook.respond(invitationId, 'accept', approvedRole);
    if (ok) {
      await loadLibrary();
      void notifHook.refresh();
    }
  };

  const handleDecline = async (invitationId: string) => {
    const ok = await invHook.respond(invitationId, 'decline');
    if (ok) {
      void notifHook.refresh();
    }
  };

  const isRefreshing = notifHook.isLoading || invHook.isLoading;
  const hasInboxItems =
    invHook.pendingIncomingInvitations.length > 0 ||
    invHook.pendingIncomingRequests.length > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Inbox & Activity</Text>
        {notifHook.unreadCount > 0 ? (
          <Pressable
            onPress={() => void notifHook.markRead()}
            style={styles.markReadBtn}
          >
            <Text style={styles.markReadText}>Mark read</Text>
          </Pressable>
        ) : (
          <View style={{ width: 68 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#C26D53"
          />
        }
      >
        {invHook.error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{invHook.error}</Text>
          </View>
        ) : null}

        {/* Invitations Waiting for User */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Invitations</Text>
          {invHook.isLoading && !hasInboxItems ? (
            <ActivityIndicator color="#C26D53" />
          ) : !hasInboxItems ? (
            <View style={styles.emptyCard}>
              <Ionicons name="mail-open-outline" size={28} color="#B58E76" />
              <Text style={styles.emptyTitle}>No invitations waiting for you.</Text>
              <Text style={styles.emptySub}>
                Have a 6-character code from a friend? Enter it to request access.
              </Text>
              <Pressable
                onPress={() => router.push('/journal/join')}
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnText}>Join a Journal</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cardStack}>
              {invHook.pendingIncomingInvitations.map((inv) => (
                <InvitationMessageCard
                  key={inv.id}
                  invitation={inv}
                  isBusy={invHook.busyId === inv.id}
                  onAccept={(id) => void handleAccept(id)}
                  onDecline={(id) => void handleDecline(id)}
                />
              ))}
              {invHook.pendingIncomingRequests.map((req) => (
                <InvitationMessageCard
                  key={req.id}
                  invitation={req}
                  isBusy={invHook.busyId === req.id}
                  onAccept={(id, role) =>
                    void handleAccept(id, role ?? 'editor')
                  }
                  onDecline={(id) => void handleDecline(id)}
                />
              ))}
            </View>
          )}
        </View>

        {/* Recent Activity Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Activity</Text>
          {notifHook.notifications.length === 0 ? (
            <View style={styles.emptySmall}>
              <Text style={styles.emptySub}>No recent activity yet.</Text>
            </View>
          ) : (
            <View style={styles.notifList}>
              {notifHook.notifications.map((item) => {
                const isUnread = !item.readAt;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      if (isUnread) void notifHook.markRead([item.id]);
                      if (item.journalId && item.type === 'join_request') {
                        router.push(`/journal/share?journalId=${item.journalId}`);
                      } else if (
                        item.journalId &&
                        (item.type === 'invitation_accepted' ||
                          item.type === 'member_joined' ||
                          item.type === 'role_changed')
                      ) {
                        router.push(`/journal/${item.journalId}`);
                      }
                    }}
                    style={[
                      styles.notifRow,
                      isUnread && styles.notifRowUnread,
                    ]}
                  >
                    <View
                      style={[
                        styles.notifIcon,
                        isUnread && styles.notifIconUnread,
                      ]}
                    >
                      <Ionicons
                        name={getNotificationIcon(item.type)}
                        size={18}
                        color={isUnread ? '#C26D53' : '#8F8073'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notifTitle}>{item.title}</Text>
                      {item.body ? (
                        <Text numberOfLines={2} style={styles.notifBody}>
                          {item.body}
                        </Text>
                      ) : null}
                      <Text style={styles.notifTime}>
                        {formatRelativeTime(item.createdAt)}
                      </Text>
                    </View>
                    {isUnread ? <View style={styles.unreadDot} /> : null}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF9F2',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE4D7',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9DDD0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
  },
  markReadBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FCEEE6',
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C26D53',
  },
  scrollContent: {
    padding: 18,
    gap: 22,
    paddingBottom: 42,
  },
  errorBanner: {
    backgroundColor: '#FFF1F1',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3CECE',
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: DIARY_THEME.accentDanger,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
  },
  cardStack: {
    gap: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EADFD2',
    alignItems: 'center',
    gap: 6,
  },
  emptySmall: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EADFD2',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  emptySub: {
    fontSize: 12.5,
    color: DIARY_THEME.inkMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FCEEE6',
    borderWidth: 1,
    borderColor: '#E9C8B3',
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#C26D53',
  },
  notifList: {
    gap: 8,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDE2D6',
  },
  notifRowUnread: {
    backgroundColor: '#FFFDF9',
    borderColor: '#E5C6B3',
  },
  notifIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F3ECE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifIconUnread: {
    backgroundColor: '#FCEEE6',
  },
  notifTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  notifBody: {
    fontSize: 12.5,
    color: DIARY_THEME.inkSecondary,
    marginTop: 2,
  },
  notifTime: {
    fontSize: 11,
    color: DIARY_THEME.inkMuted,
    marginTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#C26D53',
    marginTop: 6,
  },
});
