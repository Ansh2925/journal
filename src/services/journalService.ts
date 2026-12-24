import { requireSupabase } from '@/lib/supabase';
import { Journal, JournalCollaborator } from '@/document/types';
import {
  JournalMemberRoleDb,
  JournalSettingsRow,
  ProfileRow,
} from '@/types/database';
import { dbRowToJournal, journalToDbInsert } from './mappers';
import { isUuid, withRetry } from './retry';
import { getSignedStorageUrl } from './storageService';

export async function fetchAccessibleJournalsRemote(
  currentUserId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<Journal[]> {
  const client = requireSupabase();
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  return withRetry(async () => {
    const { data: journalRows, error } = await client
      .from('journals')
      .select('*')
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw new Error(error.message);
    if (!journalRows || journalRows.length === 0) return [];

    const journalIds = journalRows.map((j) => j.id);

    const [membersRes, pagesRes, settingsRes] = await Promise.all([
      client
        .from('journal_members')
        .select('*')
        .in('journal_id', journalIds)
        .eq('status', 'active'),
      client
        .from('pages')
        .select('id, journal_id, page_order')
        .in('journal_id', journalIds)
        .order('page_order', { ascending: true }),
      client.from('journal_settings').select('*').in('journal_id', journalIds),
    ]);

    if (membersRes.error) throw new Error(membersRes.error.message);

    const members = membersRes.data ?? [];
    const pages = pagesRes.data ?? [];
    const settingsList = settingsRes.data ?? [];

    const userIds = Array.from(
      new Set([
        ...journalRows.map((j) => j.owner_id),
        ...members.map((m) => m.user_id),
      ])
    );

    const profilesById: Record<string, ProfileRow> = {};
    if (userIds.length > 0) {
      const { data: profileRows } = await client
        .from('profiles')
        .select('*')
        .in('id', userIds);
      for (const p of profileRows ?? []) {
        profilesById[p.id] = p;
      }
    }

    const hydrated = await Promise.all(
      journalRows.map(async (row) => {
        const jMembers = members.filter((m) => m.journal_id === row.id);
        const jPageIds = pages
          .filter((p) => p.journal_id === row.id)
          .map((p) => p.id);
        const jSettings =
          settingsList.find((s) => s.journal_id === row.id) ?? null;

        const journal = dbRowToJournal({
          row,
          members: jMembers,
          profilesById,
          currentUserId,
          pageIds: jPageIds,
          settings: jSettings,
        });

        if (
          journal.coverImageUri &&
          !journal.coverImageUri.startsWith('http') &&
          !journal.coverImageUri.startsWith('file://')
        ) {
          const signed = await getSignedStorageUrl(
            'journal-covers',
            journal.coverImageUri
          );
          if (signed) {
            journal.coverImageUri = signed;
          }
        }
        return journal;
      })
    );

    return hydrated;
  });
}

export async function fetchJournalByIdRemote(
  journalId: string,
  currentUserId: string
): Promise<Journal | null> {
  if (!isUuid(journalId)) return null;
  const client = requireSupabase();
  const { data: row, error } = await client
    .from('journals')
    .select('*')
    .eq('id', journalId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!row) return null;

  const [membersRes, pagesRes, settingsRes] = await Promise.all([
    client
      .from('journal_members')
      .select('*')
      .eq('journal_id', journalId)
      .eq('status', 'active'),
    client
      .from('pages')
      .select('id, page_order')
      .eq('journal_id', journalId)
      .order('page_order', { ascending: true }),
    client
      .from('journal_settings')
      .select('*')
      .eq('journal_id', journalId)
      .maybeSingle(),
  ]);

  const members = membersRes.data ?? [];
  const userIds = Array.from(
    new Set([row.owner_id, ...members.map((m) => m.user_id)])
  );
  const profilesById: Record<string, ProfileRow> = {};
  if (userIds.length > 0) {
    const { data: profileRows } = await client
      .from('profiles')
      .select('*')
      .in('id', userIds);
    for (const p of profileRows ?? []) {
      profilesById[p.id] = p;
    }
  }

  return dbRowToJournal({
    row,
    members,
    profilesById,
    currentUserId,
    pageIds: (pagesRes.data ?? []).map((p) => p.id),
    settings: settingsRes.data ?? null,
  });
}

export async function createJournalRemote(
  journal: Journal,
  ownerId: string
): Promise<Journal> {
  const client = requireSupabase();
  let resolvedOwnerId = ownerId;
  if (!isUuid(resolvedOwnerId)) {
    const { data: authData } = await client.auth.getUser();
    if (authData.user && isUuid(authData.user.id)) {
      resolvedOwnerId = authData.user.id;
    } else {
      throw new Error('Please sign in with an active account to create a journal.');
    }
  }
  const payload = journalToDbInsert(journal, resolvedOwnerId);

  const { data: row, error } = await client
    .from('journals')
    .insert(payload)
    .select('*')
    .single();

  if (error || !row) {
    throw new Error(error?.message || 'Failed to create journal on server.');
  }

  return {
    ...journal,
    id: row.id,
    ownerId: row.owner_id,
    visibility: row.visibility,
    shareCode: row.share_code ?? undefined,
    currentUserRole: 'owner',
    currentUserPermissions: { canEditOthers: true, canDeleteOthers: true },
    createdAt: Date.parse(row.created_at) || journal.createdAt,
    updatedAt: Date.parse(row.updated_at) || journal.updatedAt,
  };
}

export async function updateJournalRemote(journal: Journal): Promise<void> {
  if (!isUuid(journal.id)) return;
  const client = requireSupabase();
  const payload = journalToDbInsert(journal, journal.ownerId ?? '');
  const { error } = await client
    .from('journals')
    .update({
      title: payload.title,
      description: payload.description,
      cover_url: payload.cover_url,
      cover_id: payload.cover_id,
      cover_type: payload.cover_type,
      metadata: payload.metadata,
    })
    .eq('id', journal.id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteJournalRemote(journalId: string): Promise<void> {
  if (!isUuid(journalId)) return;
  const client = requireSupabase();
  const { error } = await client.from('journals').delete().eq('id', journalId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function shareJournalWithUserRemote(params: {
  journalId: string;
  targetEmail: string;
  role: Extract<JournalMemberRoleDb, 'editor' | 'viewer'>;
  canEditOthers?: boolean;
  canDeleteOthers?: boolean;
}): Promise<JournalCollaborator> {
  const client = requireSupabase();
  const cleanEmail = params.targetEmail.trim().toLowerCase();

  const { data, error } = await client.rpc('share_journal_by_email', {
    target_journal_id: params.journalId,
    target_email: cleanEmail,
    target_role: params.role,
    edit_others: Boolean(params.canEditOthers),
    delete_others: Boolean(params.canDeleteOthers),
  });

  if (error) {
    throw new Error(error.message);
  }

  const invited = Array.isArray(data) ? data[0] : data;
  if (!invited) {
    throw new Error(`No registered journal user found for ${cleanEmail}.`);
  }

  return {
    id: invited.user_id,
    name: invited.full_name || invited.email,
    role: invited.role === 'editor' ? 'editor' : 'viewer',
    addedAt: Date.parse(invited.joined_at) || Date.now(),
  };
}

export async function removeJournalMemberRemote(
  journalId: string,
  memberUserId: string
): Promise<void> {
  if (!isUuid(journalId) || !isUuid(memberUserId)) return;
  const client = requireSupabase();
  const { error } = await client.rpc('remove_journal_member', {
    target_journal_id: journalId,
    target_member_user_id: memberUserId,
  });
  if (error) throw new Error(error.message);
}

export async function updateJournalSettingsRemote(
  journalId: string,
  settings: Partial<
    Pick<
      JournalSettingsRow,
      'allow_collaboration' | 'can_edit_others' | 'can_delete_others'
    >
  >
): Promise<void> {
  if (!isUuid(journalId)) return;
  const client = requireSupabase();
  const { error } = await client.rpc('update_journal_collaboration_settings', {
    target_journal_id: journalId,
    p_allow_collaboration: Boolean(settings.allow_collaboration ?? true),
    p_can_edit_others: Boolean(settings.can_edit_others ?? false),
    p_can_delete_others: Boolean(settings.can_delete_others ?? false),
  });
  if (error) throw new Error(error.message);
}
