import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InvitationMessageCard } from '@/collaboration/InvitationMessageCard';
import { MemberList } from '@/collaboration/MemberList';
import { ShareCodeCard } from '@/collaboration/ShareCodeCard';
import { InviteUserPreview } from '@/document/types';
import { useJournalInvitations } from '@/hooks/useJournalInvitations';
import { useJournalMembership } from '@/hooks/useJournalMembership';
import { useJournalSharing } from '@/hooks/useJournalSharing';
import { isJournalOwner } from '@/library/journalFilters';
import { findUserForInvite } from '@/services/journalInvitationService';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';
import { DIARY_THEME } from '@/theme/diaryTheme';

export default function JournalShareScreen() {
  const { journalId } = useLocalSearchParams<{ journalId: string }>();
  const authUser = useAuthStore((s) => s.user);
  const currentUserId = authUser?.id ?? 'local-user';
  const journal = useLibraryStore((s) =>
    s.journals.find((j) => j.id === journalId)
  );
  const refreshJournal = useLibraryStore((s) => s.refreshJournal);

  const sharing = useJournalSharing(journalId);
  const membership = useJournalMembership(
    journalId,
    currentUserId,
    journal?.ownerId
  );
  const invHook = useJournalInvitations(currentUserId, {
    journalId,
    onAccepted: () => {
      void membership.refresh();
      if (journalId) void refreshJournal(journalId);
    },
  });

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviteMessage, setInviteMessage] = useState('');
  const [previewUser, setPreviewUser] = useState<InviteUserPreview | null>(null);
  const [lookupState, setLookupState] = useState<
    'idle' | 'searching' | 'found' | 'not_found'
  >('idle');
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (journalId) void refreshJournal(journalId);
  }, [journalId, refreshJournal]);

  if (!journal || !journalId) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator color="#C26D53" />
        </View>
      </SafeAreaView>
    );
  }

  const isOwner = isJournalOwner(journal, currentUserId);
  const isShared = journal.visibility === 'shared';
  const settings = journal.sharingPermissions ?? {
    allowCollaboration: isShared,
    allowEditOthers: false,
    allowDeleteOthers: false,
  };

  const handleToggleSharing = (nextValue: boolean) => {
    if (nextValue) {
      void sharing.enable(true);
      return;
    }
    Alert.alert(
      'Disable Sharing?',
      'The current sharing code will be invalidated and pending invitations cancelled. Do you also want to remove existing members?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Keep Members',
          onPress: () => void sharing.disable(false),
        },
        {
          text: 'Remove Members',
          style: 'destructive',
          onPress: () => {
            void sharing.disable(true).then(() => membership.refresh());
          },
        },
      ]
    );
  };

  const handleLookup = async () => {
    const clean = inviteEmail.trim().toLowerCase();
    if (!clean) return;
    setLookupState('searching');
    setInviteSuccess(null);
    sharing.clearError();
    try {
      const found = await findUserForInvite(clean);
      setPreviewUser(found);
      setLookupState(found ? 'found' : 'not_found');
    } catch {
      setPreviewUser(null);
      setLookupState('not_found');
    }
  };

  const handleSendInvite = async () => {
    const clean = inviteEmail.trim().toLowerCase();
    if (!clean) return;
    setInviteSuccess(null);
    const ok = await sharing.invite({
      recipientEmail: clean,
      role: inviteRole,
      message: inviteMessage.trim() || undefined,
    });
    if (ok) {
      setInviteSuccess(`Invitation sent to ${previewUser?.fullName ?? clean}`);
      setInviteEmail('');
      setInviteMessage('');
      setPreviewUser(null);
      setLookupState('idle');
      void invHook.refresh();
    }
  };

  const handleUpdateDefaults = (patch: Partial<typeof settings>) => {
    void sharing.updateSettings({
      ...settings,
      ...patch,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={DIARY_THEME.inkPrimary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.headerTitle}>
            Sharing & Members
          </Text>
          <Text numberOfLines={1} style={styles.headerSub}>
            {journal.title}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Collaboration Status */}
          <View style={styles.sectionCard}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.cardTitle}>
                  {isShared ? 'Shared Journal' : 'Private Journal'}
                </Text>
                <Text style={styles.cardSub}>
                  {isShared
                    ? 'Active sharing code enabled. Approve requests before anyone joins.'
                    : 'Only you can view and edit this journal.'}
                </Text>
              </View>
              {isOwner ? (
                <Switch
                  value={isShared}
                  disabled={sharing.isBusy}
                  trackColor={{ false: '#DDD3C7', true: '#D98E77' }}
                  thumbColor="#FFFFFF"
                  onValueChange={handleToggleSharing}
                />
              ) : null}
            </View>
          </View>

          {sharing.error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{sharing.error}</Text>
            </View>
          ) : null}

          {/* Share Code Card */}
          {isOwner && isShared && journal.shareCode ? (
            <ShareCodeCard
              code={journal.shareCode}
              journalTitle={journal.title}
              isBusy={sharing.isBusy}
              onRegenerate={() => {
                void sharing.regenerate();
              }}
            />
          ) : null}

          {/* Invite Member Form (Owner only) */}
          {isOwner ? (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Invite Member</Text>
              <Text style={styles.cardSub}>
                Send a personal message-style invitation to a registered Everpage user.
              </Text>

              <View style={styles.lookupRow}>
                <TextInput
                  value={inviteEmail}
                  onChangeText={(t) => {
                    setInviteEmail(t);
                    setPreviewUser(null);
                    setLookupState('idle');
                    setInviteSuccess(null);
                  }}
                  placeholder="friend@example.com"
                  placeholderTextColor={DIARY_THEME.inkMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[styles.input, { flex: 1 }]}
                />
                <Pressable
                  onPress={() => void handleLookup()}
                  style={styles.lookupBtn}
                >
                  {lookupState === 'searching' ? (
                    <ActivityIndicator size="small" color={DIARY_THEME.inkPrimary} />
                  ) : (
                    <Text style={styles.lookupBtnText}>Find</Text>
                  )}
                </Pressable>
              </View>

              {lookupState === 'found' && previewUser ? (
                <View style={styles.foundPill}>
                  {previewUser.avatarUrl ? (
                    <Image
                      source={{ uri: previewUser.avatarUrl }}
                      style={styles.foundAvatar}
                    />
                  ) : (
                    <View style={styles.foundAvatarFallback}>
                      <Text style={styles.foundInitial}>
                        {previewUser.fullName.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.foundName}>{previewUser.fullName}</Text>
                  <Ionicons name="checkmark-circle" size={16} color="#5B8C67" />
                </View>
              ) : null}

              {lookupState === 'not_found' ? (
                <Text style={styles.notFoundText}>
                  No Everpage account found for that email address.
                </Text>
              ) : null}

              <View style={styles.roleRow}>
                {(['editor', 'viewer'] as const).map((r) => {
                  const active = inviteRole === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setInviteRole(r)}
                      style={[
                        styles.roleChoice,
                        active && styles.roleChoiceActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleChoiceTitle,
                          active && styles.roleChoiceTitleActive,
                        ]}
                      >
                        {r === 'editor' ? 'Editor' : 'Viewer'}
                      </Text>
                      <Text style={styles.roleChoiceSub}>
                        {r === 'editor' ? 'Can add & edit' : 'Read only'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={inviteMessage}
                onChangeText={setInviteMessage}
                placeholder="Hey! I created a journal for our memories. Join me and let's write together!"
                placeholderTextColor={DIARY_THEME.inkMuted}
                multiline
                maxLength={500}
                style={[styles.input, styles.messageInput]}
              />

              {inviteSuccess ? (
                <Text style={styles.successText}>{inviteSuccess}</Text>
              ) : null}

              <Pressable
                disabled={sharing.isBusy || !inviteEmail.trim()}
                onPress={() => void handleSendInvite()}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  (sharing.isBusy || !inviteEmail.trim()) && styles.btnDisabled,
                  pressed && { opacity: 0.85 },
                ]}
              >
                {sharing.isBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Send Invitation</Text>
                )}
              </Pressable>
            </View>
          ) : null}

          {/* Pending Join Requests (Owner approves/rejects) */}
          {isOwner && invHook.pendingIncomingRequests.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>
                Pending Join Requests ({invHook.pendingIncomingRequests.length})
              </Text>
              {invHook.pendingIncomingRequests.map((req) => (
                <InvitationMessageCard
                  key={req.id}
                  invitation={req}
                  isBusy={invHook.busyId === req.id}
                  onAccept={(id, role) =>
                    void invHook.respond(id, 'accept', role ?? 'editor')
                  }
                  onDecline={(id) => void invHook.respond(id, 'decline')}
                />
              ))}
            </View>
          ) : null}

          {/* Pending Sent Invitations */}
          {isOwner && invHook.pendingOutgoing.length > 0 ? (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>
                Pending Invitations ({invHook.pendingOutgoing.length})
              </Text>
              {invHook.pendingOutgoing.map((inv) => (
                <View key={inv.id} style={styles.pendingRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pendingName}>{inv.recipientName}</Text>
                    <Text style={styles.pendingMeta}>
                      Invited as {inv.role} • Pending
                    </Text>
                  </View>
                  <Pressable
                    disabled={invHook.busyId === inv.id}
                    onPress={() =>
                      Alert.alert(
                        'Cancel Invitation?',
                        `Cancel the pending invitation for ${inv.recipientName}?`,
                        [
                          { text: 'Keep', style: 'cancel' },
                          {
                            text: 'Cancel Invite',
                            style: 'destructive',
                            onPress: () => void invHook.cancel(inv.id),
                          },
                        ]
                      )
                    }
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          {/* Active Members */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Members</Text>
            {membership.isLoading && membership.members.length === 0 ? (
              <ActivityIndicator color="#C26D53" />
            ) : (
              <MemberList
                members={membership.members}
                isOwner={isOwner}
                busyMemberId={membership.busyMemberId}
                onUpdateMember={(params) => {
                  void membership.updateMember(params);
                }}
                onRemoveMember={(id) => {
                  void membership.removeMember(id);
                }}
              />
            )}
          </View>

          {/* Default Permission Policy (Owner only) */}
          {isOwner ? (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Default Permissions</Text>
              <Text style={styles.cardSub}>
                Applied when new members join. Individual member toggles above always take precedence.
              </Text>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>Allow new collaboration requests</Text>
                <Switch
                  value={settings.allowCollaboration}
                  disabled={sharing.isBusy}
                  trackColor={{ false: '#DDD3C7', true: '#D98E77' }}
                  thumbColor="#FFFFFF"
                  onValueChange={(val) =>
                    handleUpdateDefaults({ allowCollaboration: val })
                  }
                />
              </View>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>
                  Can new editors edit others&apos; elements?
                </Text>
                <Switch
                  value={settings.allowEditOthers}
                  disabled={sharing.isBusy}
                  trackColor={{ false: '#DDD3C7', true: '#D98E77' }}
                  thumbColor="#FFFFFF"
                  onValueChange={(val) =>
                    handleUpdateDefaults({ allowEditOthers: val })
                  }
                />
              </View>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>
                  Can new editors delete others&apos; elements?
                </Text>
                <Switch
                  value={settings.allowDeleteOthers}
                  disabled={sharing.isBusy}
                  trackColor={{ false: '#DDD3C7', true: '#D98E77' }}
                  thumbColor="#FFFFFF"
                  onValueChange={(val) =>
                    handleUpdateDefaults({ allowDeleteOthers: val })
                  }
                />
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF9F2',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  headerSub: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
  },
  scrollContent: {
    padding: 18,
    gap: 14,
    paddingBottom: 42,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#EADFD2',
    gap: 10,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: DIARY_THEME.inkPrimary,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  cardSub: {
    fontSize: 12.5,
    lineHeight: 17,
    color: DIARY_THEME.inkMuted,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorBanner: {
    backgroundColor: '#FFF1F1',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3CECE',
  },
  errorBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: DIARY_THEME.accentDanger,
  },
  lookupRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4D8CA',
    backgroundColor: '#FAF7F4',
    paddingHorizontal: 12,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
  },
  messageInput: {
    minHeight: 74,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  lookupBtn: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3E7DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lookupBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  foundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#F2F8F3',
    borderWidth: 1,
    borderColor: '#CFE4D3',
  },
  foundAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  foundAvatarFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D6E8DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  foundInitial: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2D5236',
  },
  foundName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  notFoundText: {
    fontSize: 12,
    color: DIARY_THEME.accentDanger,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  roleChoice: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E8DDD0',
    backgroundColor: '#FAF6F1',
  },
  roleChoiceActive: {
    borderColor: '#C26D53',
    backgroundColor: '#FCEEE6',
  },
  roleChoiceTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  roleChoiceTitleActive: {
    color: DIARY_THEME.inkPrimary,
  },
  roleChoiceSub: {
    fontSize: 11.5,
    color: DIARY_THEME.inkMuted,
    marginTop: 2,
  },
  successText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#3F734B',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 13,
    backgroundColor: '#C26D53',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    backgroundColor: '#D6BFB2',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3EAE0',
  },
  pendingName: {
    fontSize: 14,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  pendingMeta: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#FFF1F1',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.accentDanger,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  settingLabel: {
    flex: 1,
    paddingRight: 12,
    fontSize: 13,
    color: DIARY_THEME.inkSecondary,
  },
});
