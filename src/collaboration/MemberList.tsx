import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { JournalMemberDetail } from '@/services/journalMembershipService';
import { DIARY_THEME } from '@/theme/diaryTheme';
import { MemberRoleSelector } from './MemberRoleSelector';

interface MemberListProps {
  members: JournalMemberDetail[];
  isOwner: boolean;
  busyMemberId?: string | null;
  onUpdateMember: (params: {
    memberUserId: string;
    role: 'editor' | 'viewer';
    canEditOthers?: boolean;
    canDeleteOthers?: boolean;
  }) => void | Promise<void>;
  onRemoveMember: (memberUserId: string) => void | Promise<void>;
}

export function MemberList({
  members,
  isOwner,
  busyMemberId = null,
  onUpdateMember,
  onRemoveMember,
}: MemberListProps) {
  const activeMembers = members.filter((m) => (m.status ?? 'active') === 'active');

  const confirmRemove = (member: JournalMemberDetail) => {
    Alert.alert(
      'Remove Member?',
      `${member.name} will immediately lose access to this journal.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => void onRemoveMember(member.id),
        },
      ]
    );
  };

  if (activeMembers.length === 0) {
    return (
      <Text style={styles.empty}>No active members yet.</Text>
    );
  }

  return (
    <View style={styles.list}>
      {activeMembers.map((member) => {
        const isBusy = busyMemberId === member.id;
        const initials = member.name.trim().slice(0, 1).toUpperCase() || '?';

        return (
          <View key={member.id} style={styles.card}>
            <View style={styles.topRow}>
              {member.avatarUrl ? (
                <Image
                  source={{ uri: member.avatarUrl }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.name}>
                  {member.name}
                </Text>
                <Text style={styles.status}>
                  {member.isOwner
                    ? 'Owner • Full access'
                    : `${member.role === 'editor' ? 'Editor' : 'Viewer'} • Active`}
                </Text>
              </View>

              {member.isOwner ? (
                <View style={styles.ownerPill}>
                  <Text style={styles.ownerPillText}>Owner</Text>
                </View>
              ) : isOwner ? (
                <View style={styles.ownerControls}>
                  <MemberRoleSelector
                    value={member.role}
                    disabled={isBusy}
                    onChange={(nextRole) =>
                      void onUpdateMember({
                        memberUserId: member.id,
                        role: nextRole,
                        canEditOthers:
                          nextRole === 'viewer' ? false : member.canEditOthers,
                        canDeleteOthers:
                          nextRole === 'viewer' ? false : member.canDeleteOthers,
                      })
                    }
                  />
                  <Pressable
                    disabled={isBusy}
                    hitSlop={8}
                    onPress={() => confirmRemove(member)}
                    style={styles.removeBtn}
                    accessibilityLabel={`Remove ${member.name}`}
                  >
                    <Ionicons
                      name="person-remove-outline"
                      size={17}
                      color={DIARY_THEME.accentDanger}
                    />
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.roleStatic}>
                  {member.role === 'editor' ? 'Editor' : 'Viewer'}
                </Text>
              )}
            </View>

            {/* Per-member element-level permissions for active editors */}
            {isOwner && !member.isOwner && member.role === 'editor' ? (
              <View style={styles.permBox}>
                <View style={styles.permRow}>
                  <Text style={styles.permLabel}>
                    Can edit others&apos; elements
                  </Text>
                  <Switch
                    value={Boolean(member.canEditOthers)}
                    disabled={isBusy}
                    trackColor={{ false: '#DDD3C7', true: '#D98E77' }}
                    thumbColor="#FFFFFF"
                    onValueChange={(val) =>
                      void onUpdateMember({
                        memberUserId: member.id,
                        role: member.role,
                        canEditOthers: val,
                        canDeleteOthers: member.canDeleteOthers,
                      })
                    }
                  />
                </View>
                <View style={styles.permRow}>
                  <Text style={styles.permLabel}>
                    Can delete others&apos; elements
                  </Text>
                  <Switch
                    value={Boolean(member.canDeleteOthers)}
                    disabled={isBusy}
                    trackColor={{ false: '#DDD3C7', true: '#D98E77' }}
                    thumbColor="#FFFFFF"
                    onValueChange={(val) =>
                      void onUpdateMember({
                        memberUserId: member.id,
                        role: member.role,
                        canEditOthers: member.canEditOthers,
                        canDeleteOthers: val,
                      })
                    }
                  />
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  empty: {
    fontSize: 13,
    color: DIARY_THEME.inkMuted,
    paddingVertical: 6,
  },
  card: {
    backgroundColor: '#FFFDF9',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDE2D6',
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3E4D7',
  },
  avatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EBD9CB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  status: {
    fontSize: 11.5,
    color: DIARY_THEME.inkMuted,
    marginTop: 1,
  },
  ownerPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FADCE7',
  },
  ownerPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  ownerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFF1F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleStatic: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  permBox: {
    borderTopWidth: 1,
    borderTopColor: '#F1E8DD',
    paddingTop: 8,
    gap: 4,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  permLabel: {
    fontSize: 12.5,
    color: DIARY_THEME.inkSecondary,
  },
});
