import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Journal, JournalCollaborator } from '@/document/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  getEffectivePermissions,
  isJournalOwner,
} from '@/library/journalFilters';
import { DIARY_THEME } from '@/theme/diaryTheme';

type SheetPanelMode = 'menu' | 'rename' | 'sharing' | 'owner_info' | 'collaborators';

interface JournalActionSheetProps {
  journal: Journal | null;
  currentUserId: string;
  onClose: () => void;
  onOpen: (journal: Journal) => void;
  onRename: (journalId: string, newTitle: string) => Promise<void>;
  onChangeCover: (journal: Journal) => void;
  onSaveCollaborators: (
    journalId: string,
    collaborators: JournalCollaborator[]
  ) => Promise<void>;
  onInviteByEmail?: (
    journalId: string,
    email: string,
    role: 'editor' | 'viewer'
  ) => Promise<JournalCollaborator | null>;
  onOpenSharing?: (journal: Journal) => void;
  onRemoveMember?: (journalId: string, memberId: string) => Promise<void>;
  onDuplicate: (journalId: string) => Promise<void>;
  onDelete: (journalId: string) => Promise<void>;
  onLeave: (journalId: string) => Promise<void>;
}

const COLLABORATOR_AVATARS = ['#F4B8CC', '#B8D4E8', '#C9DFBE', '#E9C9A2'];

export function JournalActionSheet({
  journal,
  currentUserId,
  onClose,
  onOpen,
  onRename,
  onChangeCover,
  onSaveCollaborators,
  onInviteByEmail,
  onOpenSharing,
  onRemoveMember,
  onDuplicate,
  onDelete,
  onLeave,
}: JournalActionSheetProps) {
  const [mode, setMode] = useState<SheetPanelMode>('menu');
  const [renameText, setRenameText] = useState('');
  const [newCollabName, setNewCollabName] = useState('');
  const [newCollabRole, setNewCollabRole] = useState<'editor' | 'viewer'>('editor');
  const [sharingError, setSharingError] = useState<string | null>(null);
  const [isUpdatingShare, setIsUpdatingShare] = useState(false);

  if (!journal) return null;

  const isOwner = isJournalOwner(journal, currentUserId);
  const permissions = getEffectivePermissions(journal, currentUserId);
  const collaborators = journal.collaborators ?? [];
  const useRemoteInvite = isSupabaseConfigured() && Boolean(onInviteByEmail);

  const resetAndClose = () => {
    setMode('menu');
    setRenameText('');
    setNewCollabName('');
    setSharingError(null);
    onClose();
  };

  const handleConfirmDelete = () => {
    Alert.alert(
      'Delete Journal?',
      `Remove "${journal.title}" and its pages permanently from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await onDelete(journal.id);
            resetAndClose();
          },
        },
      ]
    );
  };

  const handleConfirmLeave = () => {
    Alert.alert(
      'Leave Shared Journal?',
      `Remove "${journal.title}" from your shared shelf?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            await onLeave(journal.id);
            resetAndClose();
          },
        },
      ]
    );
  };

  const handleAddCollaborator = async () => {
    const clean = newCollabName.trim();
    if (!clean || isUpdatingShare) return;
    setSharingError(null);

    if (useRemoteInvite && onInviteByEmail) {
      setIsUpdatingShare(true);
      try {
        await onInviteByEmail(journal.id, clean.toLowerCase(), newCollabRole);
        setNewCollabName('');
      } catch (err) {
        setSharingError(
          err instanceof Error ? err.message : 'Unable to invite collaborator.'
        );
      } finally {
        setIsUpdatingShare(false);
      }
      return;
    }

    const exists = collaborators.some(
      (c) => c.name.toLowerCase() === clean.toLowerCase()
    );
    if (exists) {
      setNewCollabName('');
      return;
    }
    const next: JournalCollaborator[] = [
      ...collaborators,
      {
        id: `collab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: clean,
        role: newCollabRole,
        avatarColor:
          COLLABORATOR_AVATARS[collaborators.length % COLLABORATOR_AVATARS.length],
        addedAt: Date.now(),
      },
    ];
    await onSaveCollaborators(journal.id, next);
    setNewCollabName('');
  };

  const handleRemoveCollaborator = async (collabId: string) => {
    setSharingError(null);
    if (useRemoteInvite && onRemoveMember) {
      setIsUpdatingShare(true);
      try {
        await onRemoveMember(journal.id, collabId);
      } catch (err) {
        setSharingError(
          err instanceof Error ? err.message : 'Unable to remove collaborator.'
        );
      } finally {
        setIsUpdatingShare(false);
      }
      return;
    }
    const next = collaborators.filter((c) => c.id !== collabId);
    await onSaveCollaborators(journal.id, next);
  };

  return (
    <Modal
      visible={Boolean(journal)}
      transparent
      animationType="fade"
      onShow={() => {
        setMode('menu');
        setRenameText(journal.title);
      }}
      onRequestClose={resetAndClose}
    >
      <Pressable style={styles.backdrop} onPress={resetAndClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleGroup}>
              {mode !== 'menu' ? (
                <Pressable onPress={() => setMode('menu')} style={styles.backBtn}>
                  <Ionicons name="chevron-back" size={18} color={DIARY_THEME.inkPrimary} />
                </Pressable>
              ) : null}
              <View>
                <Text numberOfLines={1} style={styles.sheetTitle}>
                  {journal.title}
                </Text>
                <Text style={styles.sheetSub}>
                  {isOwner
                    ? 'Owned by you'
                    : `Shared by ${journal.sharedBy?.name ?? journal.ownerName ?? 'Friend'}`}
                </Text>
              </View>
            </View>
            <Pressable onPress={resetAndClose} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color={DIARY_THEME.inkPrimary} />
            </Pressable>
          </View>

          {mode === 'menu' ? (
            <View style={styles.actionList}>
              <Pressable
                style={styles.actionRow}
                onPress={() => {
                  const target = journal;
                  resetAndClose();
                  onOpen(target);
                }}
              >
                <Ionicons name="book-outline" size={19} color={DIARY_THEME.inkPrimary} />
                <Text style={styles.actionText}>Open</Text>
              </Pressable>

              {isOwner ? (
                <>
                  {permissions.canRename ? (
                    <Pressable
                      style={styles.actionRow}
                      onPress={() => {
                        setRenameText(journal.title);
                        setMode('rename');
                      }}
                    >
                      <Ionicons name="pencil-outline" size={19} color={DIARY_THEME.inkPrimary} />
                      <Text style={styles.actionText}>Rename</Text>
                    </Pressable>
                  ) : null}

                  {permissions.canChangeCover ? (
                    <Pressable
                      style={styles.actionRow}
                      onPress={() => {
                        const target = journal;
                        resetAndClose();
                        onChangeCover(target);
                      }}
                    >
                      <Ionicons name="color-palette-outline" size={19} color={DIARY_THEME.inkPrimary} />
                      <Text style={styles.actionText}>Change cover</Text>
                    </Pressable>
                  ) : null}

                  {permissions.canManageSharing ? (
                    <Pressable
                      style={styles.actionRow}
                      onPress={() => {
                        if (onOpenSharing) {
                          const target = journal;
                          resetAndClose();
                          onOpenSharing(target);
                        } else {
                          setMode('sharing');
                        }
                      }}
                    >
                      <Ionicons name="people-outline" size={19} color={DIARY_THEME.inkPrimary} />
                      <Text style={styles.actionText}>
                        Manage sharing ({collaborators.length})
                      </Text>
                    </Pressable>
                  ) : null}

                  {permissions.canDuplicate ? (
                    <Pressable
                      style={styles.actionRow}
                      onPress={async () => {
                        await onDuplicate(journal.id);
                        resetAndClose();
                      }}
                    >
                      <Ionicons name="copy-outline" size={19} color={DIARY_THEME.inkPrimary} />
                      <Text style={styles.actionText}>Duplicate</Text>
                    </Pressable>
                  ) : null}

                  {permissions.canDelete ? (
                    <Pressable style={styles.actionRow} onPress={handleConfirmDelete}>
                      <Ionicons name="trash-outline" size={19} color={DIARY_THEME.accentDanger} />
                      <Text style={[styles.actionText, styles.dangerText]}>Delete</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : (
                <>
                  <Pressable
                    style={styles.actionRow}
                    onPress={() => setMode('owner_info')}
                  >
                    <Ionicons
                      name="person-circle-outline"
                      size={19}
                      color={DIARY_THEME.inkPrimary}
                    />
                    <Text style={styles.actionText}>View owner information</Text>
                  </Pressable>

                  <Pressable
                    style={styles.actionRow}
                    onPress={() => setMode('collaborators')}
                  >
                    <Ionicons name="people-outline" size={19} color={DIARY_THEME.inkPrimary} />
                    <Text style={styles.actionText}>
                      View collaborators ({collaborators.length})
                    </Text>
                  </Pressable>

                  <Pressable style={styles.actionRow} onPress={handleConfirmLeave}>
                    <Ionicons name="exit-outline" size={19} color={DIARY_THEME.accentDanger} />
                    <Text style={[styles.actionText, styles.dangerText]}>Leave journal</Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : null}

          {mode === 'rename' && isOwner && permissions.canRename ? (
            <View style={styles.panelBody}>
              <Text style={styles.fieldLabel}>Journal Title</Text>
              <TextInput
                value={renameText}
                onChangeText={setRenameText}
                autoFocus
                placeholder="Enter journal title"
                placeholderTextColor={DIARY_THEME.inkMuted}
                style={styles.input}
              />
              <Pressable
                style={styles.primaryBtn}
                onPress={async () => {
                  await onRename(journal.id, renameText);
                  resetAndClose();
                }}
              >
                <Text style={styles.primaryBtnText}>Save Title</Text>
              </Pressable>
            </View>
          ) : null}

          {mode === 'sharing' && isOwner && permissions.canManageSharing ? (
            <View style={styles.panelBody}>
              <Text style={styles.fieldLabel}>
                {useRemoteInvite ? 'Invite Collaborator by Email' : 'Add Collaborator'}
              </Text>
              <View style={styles.addRow}>
                <TextInput
                  value={newCollabName}
                  onChangeText={(value) => {
                    setNewCollabName(value);
                    setSharingError(null);
                  }}
                  placeholder={useRemoteInvite ? 'friend@example.com' : 'Friend name...'}
                  placeholderTextColor={DIARY_THEME.inkMuted}
                  keyboardType={useRemoteInvite ? 'email-address' : 'default'}
                  autoCapitalize={useRemoteInvite ? 'none' : 'words'}
                  style={[styles.input, { flex: 1 }]}
                />
                <Pressable
                  onPress={() =>
                    setNewCollabRole((r) => (r === 'editor' ? 'viewer' : 'editor'))
                  }
                  style={styles.rolePill}
                >
                  <Text style={styles.rolePillText}>
                    {newCollabRole === 'editor' ? 'Editor' : 'Viewer'}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={isUpdatingShare}
                  onPress={() => void handleAddCollaborator()}
                  style={[styles.addBtn, isUpdatingShare && { opacity: 0.6 }]}
                >
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
              {sharingError ? (
                <Text style={styles.sharingErrorText}>{sharingError}</Text>
              ) : null}

              <ScrollView style={styles.collabScroll}>
                {collaborators.length === 0 ? (
                  <Text style={styles.emptyCollabText}>
                    Private to you. Add collaborators above to track shared access.
                  </Text>
                ) : (
                  collaborators.map((person) => (
                    <View key={person.id} style={styles.collabRow}>
                      <View
                        style={[
                          styles.collabAvatar,
                          { backgroundColor: person.avatarColor ?? '#FADCE7' },
                        ]}
                      >
                        <Text style={styles.collabInitial}>
                          {person.name.slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.collabName}>{person.name}</Text>
                        <Text style={styles.collabRole}>Can {person.role}</Text>
                      </View>
                      <Pressable
                        onPress={() => void handleRemoveCollaborator(person.id)}
                        hitSlop={8}
                      >
                        <Ionicons name="close-circle-outline" size={20} color="#9C8E82" />
                      </Pressable>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          ) : null}

          {mode === 'owner_info' ? (
            <View style={styles.panelBody}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Owner</Text>
                <Text style={styles.infoValue}>
                  {journal.ownerName ?? 'Journal Owner'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Shared by</Text>
                <Text style={styles.infoValue}>
                  {journal.sharedBy?.name ?? journal.ownerName ?? 'Friend'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Access</Text>
                <Text style={styles.infoValue}>
                  {permissions.canEdit ? 'Can view & edit pages' : 'Read only'}
                </Text>
              </View>
            </View>
          ) : null}

          {mode === 'collaborators' ? (
            <View style={styles.panelBody}>
              {collaborators.length === 0 ? (
                <Text style={styles.emptyCollabText}>No collaborators listed.</Text>
              ) : (
                collaborators.map((person) => (
                  <View key={person.id} style={styles.collabRow}>
                    <View
                      style={[
                        styles.collabAvatar,
                        { backgroundColor: person.avatarColor ?? '#FADCE7' },
                      ]}
                    >
                      <Text style={styles.collabInitial}>
                        {person.name.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.collabName}>{person.name}</Text>
                      <Text style={styles.collabRole}>{person.role}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 28, 20, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1ECE6',
  },
  sheetTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4F1ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  sheetSub: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4F1ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionList: {
    gap: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  dangerText: {
    color: DIARY_THEME.accentDanger,
  },
  panelBody: {
    gap: 12,
    paddingTop: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkSecondary,
  },
  input: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4DCD3',
    backgroundColor: '#FAF7F4',
    paddingHorizontal: 12,
    fontSize: 14,
    color: DIARY_THEME.inkPrimary,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 14,
    backgroundColor: '#B58E76',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rolePill: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FADCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#B58E76',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sharingErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: DIARY_THEME.accentDanger,
  },
  collabScroll: {
    maxHeight: 190,
  },
  emptyCollabText: {
    fontSize: 13,
    color: DIARY_THEME.inkMuted,
    paddingVertical: 10,
  },
  collabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EEE8',
  },
  collabAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collabInitial: {
    fontSize: 13,
    fontWeight: '700',
    color: DIARY_THEME.inkPrimary,
  },
  collabName: {
    fontSize: 14,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
  collabRole: {
    fontSize: 12,
    color: DIARY_THEME.inkMuted,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EEE8',
  },
  infoLabel: {
    fontSize: 13,
    color: DIARY_THEME.inkMuted,
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: DIARY_THEME.inkPrimary,
  },
});
