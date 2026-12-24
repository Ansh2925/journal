import { requireSupabase } from '@/lib/supabase';
import { JournalSharingPermissions, JournalVisibility } from '@/document/types';
import { isUuid } from './retry';

export const SHARE_CODE_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const SHARE_CODE_LENGTH = 6;
const SHARE_CODE_REGEX = /^[A-Z0-9]{6}$/;

/**
 * Strips non-alphanumeric chars, uppercases, and caps at 6 characters.
 */
export function normalizeShareCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, SHARE_CODE_LENGTH);
}

export function isValidShareCode(code: string): boolean {
  return SHARE_CODE_REGEX.test(code.trim().toUpperCase());
}

export interface SharingStateResult {
  journalId: string;
  visibility: JournalVisibility;
  shareCode: string | null;
  allowCollaboration: boolean;
}

export async function enableJournalSharing(
  journalId: string,
  allowCollaboration = true
): Promise<SharingStateResult> {
  if (!isUuid(journalId)) {
    throw new Error('This journal must be synced online before sharing.');
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('enable_journal_sharing', {
    target_journal_id: journalId,
    allow_collab: allowCollaboration,
  });
  if (error) throw new Error(error.message);

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('Unable to enable sharing for this journal.');

  return {
    journalId: row.journal_id,
    visibility: row.visibility === 'shared' ? 'shared' : 'private',
    shareCode: row.share_code ?? null,
    allowCollaboration: Boolean(row.allow_collaboration),
  };
}

export async function disableJournalSharing(
  journalId: string,
  revokeMembers = false
): Promise<SharingStateResult> {
  if (!isUuid(journalId)) {
    throw new Error('This journal must be synced online before changing sharing.');
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('disable_journal_sharing', {
    target_journal_id: journalId,
    revoke_members: revokeMembers,
  });
  if (error) throw new Error(error.message);

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('Unable to disable sharing for this journal.');

  return {
    journalId: row.journal_id,
    visibility: row.visibility === 'shared' ? 'shared' : 'private',
    shareCode: row.share_code ?? null,
    allowCollaboration: Boolean(row.allow_collaboration),
  };
}

export async function regenerateShareCode(journalId: string): Promise<string> {
  if (!isUuid(journalId)) {
    throw new Error('This journal must be synced online to regenerate its code.');
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('regenerate_journal_share_code', {
    target_journal_id: journalId,
  });
  if (error) throw new Error(error.message);
  if (!data || !isValidShareCode(data)) {
    throw new Error('Server did not return a valid sharing code.');
  }
  return data;
}

export async function updateCollaborationSettings(
  journalId: string,
  settings: JournalSharingPermissions
): Promise<JournalSharingPermissions> {
  if (!isUuid(journalId)) {
    throw new Error('This journal must be synced online to update settings.');
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('update_journal_collaboration_settings', {
    target_journal_id: journalId,
    p_allow_collaboration: settings.allowCollaboration,
    p_can_edit_others: settings.allowEditOthers,
    p_can_delete_others: settings.allowDeleteOthers,
  });
  if (error) throw new Error(error.message);

  return {
    allowCollaboration: Boolean(data.allow_collaboration),
    allowEditOthers: Boolean(data.can_edit_others),
    allowDeleteOthers: Boolean(data.can_delete_others),
  };
}
