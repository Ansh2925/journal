import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { JournalInvitation } from '@/document/types';
import { JournalCoverArtwork } from '@/library/JournalCoverArtwork';
import { DIARY_THEME } from '@/theme/diaryTheme';
import { InvitationActions } from './InvitationActions';

interface InvitationMessageCardProps {
  invitation: JournalInvitation;
  isBusy?: boolean;
  onAccept: (invitationId: string, approvedRole?: 'editor' | 'viewer') => void;
  onDecline: (invitationId: string) => void;
}

function formatShortDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function InvitationMessageCard({
  invitation,
  isBusy = false,
  onAccept,
  onDecline,
}: InvitationMessageCardProps) {
  const isJoinRequest = invitation.kind === 'join_request';
  const [selectedRole, setSelectedRole] = useState<'editor' | 'viewer'>(
    invitation.role
  );

  const initials =
    invitation.senderName.trim().slice(0, 1).toUpperCase() || 'E';

  return (
    <View style={styles.card}>
      {/* Owner / Sender Header */}
      <View style={styles.senderRow}>
        {invitation.senderAvatarUrl ? (
          <Image
            source={{ uri: invitation.senderAvatarUrl }}
            style={styles.avatar}
          />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitial}>{initials}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.senderName}>
            {invitation.senderName}
          </Text>
          <Text style={styles.dateText}>
            {isJoinRequest ? 'Join request' : 'Journal invitation'} •{' '}
            {formatShortDate(invitation.createdAt)}
          </Text>
        </View>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>
            {isJoinRequest
              ? 'Request'
              : invitation.role === 'editor'
                ? 'Editor'
                : 'Viewer'}
          </Text>
        </View>
      </View>

      {/* Personal Message Bubble */}
      <View style={styles.messageBubble}>
        <Text style={styles.messageText}>
          {invitation.message?.trim() ||
            (isJoinRequest
              ? `Hi! I entered your sharing code and would love to join "${invitation.journalTitle}".`
              : `Hey! I'd love for you to join "${invitation.journalTitle}" as ${invitation.role === 'editor' ? 'an editor' : 'a viewer'}.`)}
        </Text>
      </View>

      {/* Journal Cover Preview */}
      <View style={styles.journalPreview}>
        <JournalCoverArtwork
          coverId={invitation.journalCoverId}
          coverType={invitation.journalCoverType}
          coverImageUri={invitation.journalCoverImageUri}
          coverColor={invitation.journalCoverColor}
          style={styles.miniCover}
        />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={2} style={styles.journalTitle}>
            {invitation.journalTitle}
          </Text>
          <Text style={styles.journalMeta}>
            {isJoinRequest
              ? 'Choose a role when approving'
              : `Invited as ${invitation.role === 'editor' ? 'Editor (can add & edit)' : 'Viewer (read only)'}`}
          </Text>
        </View>
      </View>

      {/* Owner picks role when approving a join request */}
      {isJoinRequest ? (
        <View style={styles.rolePicker}>
          {(['editor', 'viewer'] as const).map((r) => {
            const active = selectedRole === r;
            return (
              <Pressable
                key={r}
                onPress={() => setSelectedRole(r)}
                style={[styles.roleOption, active && styles.roleOptionActive]}
              >
                <Text
                  style={[
                    styles.roleOptionText,
                    active && styles.roleOptionTextActive,
                  ]}
                >
                  {r === 'editor' ? 'Approve as Editor' : 'Approve as Viewer'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <InvitationActions
        isBusy={isBusy}
        acceptLabel={isJoinRequest ? 'Approve' : 'Accept Invitation'}
        declineLabel={isJoinRequest ? 'Reject' : 'Decline Invitation'}
        onAccept={() =>
          onAccept(invitation.id, isJoinRequest ? selectedRole : undefined)
        }
        onDecline={() => onDecline(invitation.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#EADFD2',
    gap: 12,
    shadowColor: DIARY_THEME.shadowColor,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3E4D7',
  },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FADCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
  },
  senderName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  dateText: {
    fontSize: 11.5,
    color: DIARY_THEME.inkMuted,
    marginTop: 1,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FCEEE6',
    borderWidth: 1,
    borderColor: '#E8CBB8',
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A9583E',
  },
  messageBubble: {
    backgroundColor: '#FFF9F2',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#EFE4D7',
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: DIARY_THEME.inkPrimary,
    fontStyle: 'italic',
  },
  journalPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#FAF5EE',
  },
  miniCover: {
    width: 44,
    height: 60,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(58, 40, 26, 0.1)',
  },
  journalTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  journalMeta: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
    marginTop: 3,
  },
  rolePicker: {
    flexDirection: 'row',
    gap: 8,
  },
  roleOption: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E3D8CB',
    backgroundColor: '#FAF6F1',
    alignItems: 'center',
  },
  roleOptionActive: {
    backgroundColor: '#FADCE7',
    borderColor: '#E7A6BE',
  },
  roleOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.inkMuted,
  },
  roleOptionTextActive: {
    color: DIARY_THEME.inkPrimary,
    fontWeight: '700',
  },
});
