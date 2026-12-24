import { requireSupabase } from '@/lib/supabase';
import { JournalCollaborator, JournalMemberRole } from '@/document/types';
import { ProfileRow } from '@/types/database';
import { isUuid } from './retry';
import { getSignedStorageUrl } from './storageService';

export interface JournalMemberDetail extends JournalCollaborator {
  memberRole: JournalMemberRole;
  isOwner: boolean;
}

export async function fetchJournalMembers(
  journalId: string,
  ownerId?: string
): Promise<JournalMemberDetail[]> {
  if (!isUuid(journalId)) return [];
  const client = requireSupabase();
  const { data: rows, error } = await client
    .from('journal_members')
    .select('*')
    .eq('journal_id', journalId)
    .order('joined_at', { ascending: true });

  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) return [];

  const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
  const profilesById: Record<string, ProfileRow> = {};
  if (userIds.length > 0) {
    const { data: profiles } = await client
      .from('profiles')
      .select('*')
      .in('id', userIds);
    for (const p of profiles ?? []) {
      profilesById[p.id] = p;
    }
  }

  return Promise.all(
    rows.map(async (row) => {
      const profile = profilesById[row.user_id];
      let avatarUrl: string | undefined = profile?.avatar_url ?? undefined;
      if (avatarUrl && !avatarUrl.startsWith('http') && !avatarUrl.startsWith('file://')) {
        avatarUrl = (await getSignedStorageUrl('user-avatars', avatarUrl)) ?? undefined;
      }
      const isOwner = row.role === 'owner' || (Boolean(ownerId) && row.user_id === ownerId);
      return {
        id: row.user_id,
        name: profile?.full_name || profile?.email || 'Everpage Member',
        avatarUrl,
        role: row.role === 'editor' ? 'editor' : 'viewer',
        memberRole: isOwner ? 'owner' : row.role === 'editor' ? 'editor' : 'viewer',
        isOwner,
        status: row.status ?? 'active',
        canEditOthers: Boolean(row.can_edit_others),
        canDeleteOthers: Boolean(row.can_delete_others),
        addedAt: Date.parse(row.joined_at) || undefined,
      };
    })
  );
}

export async function updateJournalMemberPermissions(params: {
  journalId: string;
  memberUserId: string;
  role: 'editor' | 'viewer';
  canEditOthers?: boolean;
  canDeleteOthers?: boolean;
}): Promise<void> {
  if (!isUuid(params.journalId) || !isUuid(params.memberUserId)) {
    throw new Error('Invalid journal or member identifier.');
  }
  const client = requireSupabase();
  const { error } = await client.rpc('update_journal_member_permissions', {
    target_journal_id: params.journalId,
    target_member_user_id: params.memberUserId,
    next_role: params.role,
    next_can_edit_others: params.canEditOthers ?? null,
    next_can_delete_others: params.canDeleteOthers ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function removeJournalMember(
  journalId: string,
  memberUserId: string
): Promise<void> {
  if (!isUuid(journalId) || !isUuid(memberUserId)) {
    throw new Error('Invalid journal or member identifier.');
  }
  const client = requireSupabase();
  const { error } = await client.rpc('remove_journal_member', {
    target_journal_id: journalId,
    target_member_user_id: memberUserId,
  });
  if (error) throw new Error(error.message);
}
