import { requireSupabase } from '@/lib/supabase';
import {
  CoverStyle,
  CoverType,
  InviteUserPreview,
  JoinCodeResult,
  JournalInvitation,
  JournalInvitationKind,
  JournalInvitationStatus,
} from '@/document/types';
import { isValidShareCode, normalizeShareCode } from './journalSharingService';
import { isUuid } from './retry';
import { getSignedStorageUrl } from './storageService';

interface JournalMetaPreview {
  coverStyle?: CoverStyle;
  coverColor?: string;
  accentColor?: string;
  coverId?: string;
  coverType?: CoverType;
}

async function resolveStorageOrHttp(
  bucket: 'user-avatars' | 'journal-covers',
  raw: string | null | undefined
): Promise<string | undefined> {
  if (!raw) return undefined;
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('file://')) {
    return raw;
  }
  const signed = await getSignedStorageUrl(bucket, raw);
  return signed ?? undefined;
}

export async function findUserForInvite(
  email: string
): Promise<InviteUserPreview | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const client = requireSupabase();
  const { data, error } = await client.rpc('find_user_for_invite', {
    target_email: clean,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;

  return {
    userId: row.user_id,
    fullName: row.full_name || 'Everpage Member',
    avatarUrl: await resolveStorageOrHttp('user-avatars', row.avatar_url),
  };
}

export async function sendJournalInvitation(params: {
  journalId: string;
  recipientEmail: string;
  role: 'editor' | 'viewer';
  message?: string;
}): Promise<void> {
  if (!isUuid(params.journalId)) {
    throw new Error('This journal must be synced online before sending invitations.');
  }
  const client = requireSupabase();
  const { error } = await client.rpc('send_journal_invitation', {
    target_journal_id: params.journalId,
    target_recipient_email: params.recipientEmail.trim().toLowerCase(),
    target_role: params.role,
    p_message: params.message?.trim() || null,
  });
  if (error) throw new Error(error.message);
}

export async function requestJoinJournalByCode(params: {
  code: string;
  message?: string;
}): Promise<JoinCodeResult> {
  const normalized = normalizeShareCode(params.code);
  if (!isValidShareCode(normalized)) {
    throw new Error('Please enter a valid 6-character code (A-Z, 0-9).');
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('request_join_journal_by_code', {
    raw_code: normalized,
    p_message: params.message?.trim() || null,
  });
  if (error) throw new Error(error.message);

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error('Could not validate this sharing code.');
  }

  return {
    outcome: row.outcome as JoinCodeResult['outcome'],
    invitationId: row.invitation_id ?? null,
    journalId: row.journal_id,
    journalTitle: row.journal_title,
    existingRole: row.existing_role ?? null,
  };
}

export async function respondToJournalInvitation(params: {
  invitationId: string;
  decision: 'accept' | 'decline';
  approvedRole?: 'editor' | 'viewer';
}): Promise<void> {
  if (!isUuid(params.invitationId)) {
    throw new Error('Invalid invitation identifier.');
  }
  const client = requireSupabase();
  const { error } = await client.rpc('respond_to_journal_invitation', {
    target_invitation_id: params.invitationId,
    decision: params.decision,
    approved_role: params.approvedRole ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function cancelJournalInvitation(invitationId: string): Promise<void> {
  if (!isUuid(invitationId)) {
    throw new Error('Invalid invitation identifier.');
  }
  const client = requireSupabase();
  const { error } = await client.rpc('cancel_journal_invitation', {
    target_invitation_id: invitationId,
  });
  if (error) throw new Error(error.message);
}

export async function fetchMyInvitations(): Promise<JournalInvitation[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_invitations');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return [];

  return Promise.all(
    data.map(async (row) => {
      const meta = (row.journal_metadata as JournalMetaPreview | null) ?? {};
      const resolvedCoverId = row.journal_cover_id ?? meta.coverId ?? undefined;
      const resolvedCoverType: CoverType =
        (row.journal_cover_type as CoverType | undefined) ??
        meta.coverType ??
        (resolvedCoverId ? 'preset' : row.journal_cover_url ? 'custom' : 'palette');

      const [journalCoverImageUri, senderAvatarUrl, recipientAvatarUrl] =
        await Promise.all([
          resolveStorageOrHttp('journal-covers', row.journal_cover_url),
          resolveStorageOrHttp('user-avatars', row.sender_avatar_url),
          resolveStorageOrHttp('user-avatars', row.recipient_avatar_url),
        ]);

      return {
        id: row.id,
        journalId: row.journal_id,
        senderId: row.sender_id,
        recipientId: row.recipient_id,
        kind: (row.kind as JournalInvitationKind) || 'invitation',
        role: row.role === 'viewer' ? 'viewer' : 'editor',
        message: row.message ?? undefined,
        status: (row.status as JournalInvitationStatus) || 'pending',
        createdAt: Date.parse(row.created_at) || Date.now(),
        respondedAt: row.responded_at ? Date.parse(row.responded_at) : undefined,
        expiresAt: Date.parse(row.expires_at) || Date.now(),
        journalTitle: row.journal_title,
        journalCoverId: resolvedCoverId,
        journalCoverType: resolvedCoverType,
        journalCoverColor: meta.coverColor ?? '#EED5C8',
        journalAccentColor: meta.accentColor ?? '#C26D53',
        journalCoverStyle: meta.coverStyle ?? 'pastel',
        journalCoverImageUri,
        senderName: row.sender_name || 'Everpage Member',
        senderAvatarUrl,
        recipientName: row.recipient_name || 'Everpage Member',
        recipientAvatarUrl,
      };
    })
  );
}
