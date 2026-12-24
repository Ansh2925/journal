import { PAPER_BACKGROUNDS } from '@/document/constants';
import { DEFAULT_OWNER_PERMISSIONS } from '@/document/factories';
import {
  CoverStyle,
  CoverType,
  Journal,
  JournalCollaborator,
  JournalCurrentUserPermissions,
  JournalMemberRole,
  JournalPermissions,
  JournalSharingPermissions,
  JournalTypeLabel,
  JournalUserRef,
  JournalVisibility,
  PaperBackground,
  UserPreferences,
  UserProfile,
} from '@/document/types';
import { deleteAssetsForJournal } from './assetManager';
import { getDatabase } from './db';

interface JournalRow {
  id: string;
  title: string;
  subtitle: string | null;
  cover_style: string;
  cover_color: string;
  accent_color: string;
  cover_id?: string | null;
  cover_type?: string | null;
  default_background_json: string;
  page_ids_json: string;
  metadata_json: string | null;
  created_at: number;
  updated_at: number;
}

interface JournalMetadataBlob {
  journalType?: JournalTypeLabel;
  coverId?: string;
  coverType?: CoverType;
  coverImageUri?: string;
  ownerId?: string;
  ownerName?: string;
  ownerAvatarUrl?: string;
  visibility?: JournalVisibility;
  shareCode?: string;
  currentUserRole?: JournalMemberRole;
  currentUserPermissions?: JournalCurrentUserPermissions;
  isSharedWithMe?: boolean;
  sharedBy?: JournalUserRef;
  collaborators?: JournalCollaborator[];
  permissions?: JournalPermissions;
  sharingPermissions?: JournalSharingPermissions;
}

interface UserProfileRow {
  id: string;
  display_name: string;
  avatar_color: string;
  avatar_uri: string | null;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  appearance: 'light',
  dailyReminderEnabled: false,
  weeklyDigestEnabled: false,
  autoLocalBackup: true,
};

const DEFAULT_PROFILE: UserProfile = {
  id: 'local-user',
  displayName: 'Journal Owner',
  avatarColor: '#F0A3BF',
};

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToJournal(row: JournalRow): Journal {
  const meta = safeParseJson<JournalMetadataBlob>(row.metadata_json, {});
  const isShared = Boolean(meta.isSharedWithMe);

  const resolvedCoverId = row.cover_id ?? meta.coverId ?? undefined;
  const resolvedCoverType: CoverType =
    (row.cover_type as CoverType | undefined) ??
    meta.coverType ??
    (resolvedCoverId ? 'preset' : meta.coverImageUri ? 'custom' : 'palette');

  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    journalType: meta.journalType ?? 'Personal Diary',
    coverStyle: row.cover_style as CoverStyle,
    coverColor: row.cover_color,
    accentColor: row.accent_color,
    coverId: resolvedCoverId,
    coverType: resolvedCoverType,
    coverImageUri: meta.coverImageUri,
    defaultBackground: safeParseJson<PaperBackground>(
      row.default_background_json,
      PAPER_BACKGROUNDS[0]
    ),
    pageIds: safeParseJson<string[]>(row.page_ids_json, []),
    ownerId: meta.ownerId ?? 'local-user',
    ownerName: meta.ownerName ?? DEFAULT_PROFILE.displayName,
    ownerAvatarUrl: meta.ownerAvatarUrl,
    visibility: meta.visibility ?? (isShared || (meta.collaborators?.length ?? 0) > 0 ? 'shared' : 'private'),
    shareCode: meta.shareCode,
    currentUserRole: meta.currentUserRole ?? (isShared ? 'viewer' : 'owner'),
    currentUserPermissions:
      meta.currentUserPermissions ??
      (isShared
        ? { canEditOthers: false, canDeleteOthers: false }
        : { canEditOthers: true, canDeleteOthers: true }),
    isSharedWithMe: isShared,
    sharedBy: meta.sharedBy,
    collaborators: meta.collaborators ?? [],
    sharingPermissions: meta.sharingPermissions,
    permissions:
      meta.permissions ??
      (isShared
        ? {
            canEdit: true,
            canRename: false,
            canChangeCover: false,
            canManageSharing: false,
            canDuplicate: false,
            canDelete: false,
          }
        : DEFAULT_OWNER_PERMISSIONS),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeMetadata(journal: Journal): string {
  const meta: JournalMetadataBlob = {
    journalType: journal.journalType,
    coverId: journal.coverId,
    coverType: journal.coverType,
    coverImageUri: journal.coverImageUri,
    ownerId: journal.ownerId ?? 'local-user',
    ownerName: journal.ownerName ?? DEFAULT_PROFILE.displayName,
    ownerAvatarUrl: journal.ownerAvatarUrl,
    visibility: journal.visibility ?? 'private',
    shareCode: journal.shareCode,
    currentUserRole: journal.currentUserRole,
    currentUserPermissions: journal.currentUserPermissions,
    isSharedWithMe: Boolean(journal.isSharedWithMe),
    sharedBy: journal.sharedBy,
    collaborators: journal.collaborators ?? [],
    permissions: journal.permissions,
    sharingPermissions: journal.sharingPermissions,
  };
  return JSON.stringify(meta);
}

export async function listJournals(): Promise<Journal[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<JournalRow>(
    'SELECT * FROM journals ORDER BY updated_at DESC'
  );
  return rows.map(rowToJournal);
}

export async function getJournalById(journalId: string): Promise<Journal | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<JournalRow>(
    'SELECT * FROM journals WHERE id = ?',
    journalId
  );
  return row ? rowToJournal(row) : null;
}

export async function saveJournal(journal: Journal): Promise<void> {
  const db = await getDatabase();
  const metadataJson = serializeMetadata(journal);
  const resolvedCoverType: CoverType =
    journal.coverType ??
    (journal.coverId ? 'preset' : journal.coverImageUri ? 'custom' : 'palette');
  await db.runAsync(
    `INSERT INTO journals (
      id, title, subtitle, cover_style, cover_color, accent_color,
      cover_id, cover_type, default_background_json, page_ids_json,
      metadata_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      subtitle = excluded.subtitle,
      cover_style = excluded.cover_style,
      cover_color = excluded.cover_color,
      accent_color = excluded.accent_color,
      cover_id = excluded.cover_id,
      cover_type = excluded.cover_type,
      default_background_json = excluded.default_background_json,
      page_ids_json = excluded.page_ids_json,
      metadata_json = excluded.metadata_json,
      updated_at = excluded.updated_at`,
    journal.id,
    journal.title,
    journal.subtitle ?? null,
    journal.coverStyle,
    journal.coverColor,
    journal.accentColor,
    journal.coverId ?? null,
    resolvedCoverType,
    JSON.stringify(journal.defaultBackground),
    JSON.stringify(journal.pageIds),
    metadataJson,
    journal.createdAt,
    journal.updatedAt
  );
}

export async function deleteJournal(journalId: string): Promise<void> {
  await deleteAssetsForJournal(journalId);
  const db = await getDatabase();
  await db.runAsync('DELETE FROM journals WHERE id = ?', journalId);
}

export async function getUserProfile(preferredUserId?: string): Promise<UserProfile> {
  const db = await getDatabase();
  if (preferredUserId && preferredUserId !== 'local-user') {
    const exact = await db.getFirstAsync<UserProfileRow>(
      'SELECT id, display_name, avatar_color, avatar_uri FROM user_profile WHERE id = ?',
      preferredUserId
    );
    if (exact) {
      return {
        id: exact.id,
        displayName: exact.display_name,
        avatarColor: exact.avatar_color,
        avatarUri: exact.avatar_uri ?? undefined,
      };
    }
    return {
      ...DEFAULT_PROFILE,
      id: preferredUserId,
    };
  }

  const activeAuthRow = await db.getFirstAsync<{
    id: string;
    full_name: string;
    avatar_color: string;
    avatar_uri: string | null;
  }>(
    `SELECT u.id, u.full_name, u.avatar_color, u.avatar_uri
     FROM auth_sessions s
     JOIN auth_users u ON u.id = s.user_id
     ORDER BY s.created_at DESC
     LIMIT 1`
  );

  const row = await db.getFirstAsync<UserProfileRow>(
    activeAuthRow
      ? 'SELECT id, display_name, avatar_color, avatar_uri FROM user_profile WHERE id = ?'
      : 'SELECT id, display_name, avatar_color, avatar_uri FROM user_profile ORDER BY updated_at DESC LIMIT 1',
    ...(activeAuthRow ? [activeAuthRow.id] : [])
  );

  if (row) {
    return {
      id: row.id,
      displayName: row.display_name,
      avatarColor: row.avatar_color,
      avatarUri: row.avatar_uri ?? activeAuthRow?.avatar_uri ?? undefined,
    };
  }

  if (activeAuthRow) {
    return {
      id: activeAuthRow.id,
      displayName: activeAuthRow.full_name,
      avatarColor: activeAuthRow.avatar_color,
      avatarUri: activeAuthRow.avatar_uri ?? undefined,
    };
  }

  return DEFAULT_PROFILE;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO user_profile (id, display_name, avatar_color, avatar_uri, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       display_name = excluded.display_name,
       avatar_color = excluded.avatar_color,
       avatar_uri = excluded.avatar_uri,
       updated_at = excluded.updated_at`,
    profile.id,
    profile.displayName.trim() || DEFAULT_PROFILE.displayName,
    profile.avatarColor,
    profile.avatarUri ?? null,
    Date.now()
  );
}

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ preferences_json: string }>(
    'SELECT preferences_json FROM user_preferences WHERE user_id = ?',
    userId
  );
  if (!row) return DEFAULT_USER_PREFERENCES;
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...safeParseJson<Partial<UserPreferences>>(row.preferences_json, {}),
  };
}

export async function saveUserPreferences(
  userId: string,
  preferences: UserPreferences
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO user_preferences (user_id, preferences_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       preferences_json = excluded.preferences_json,
       updated_at = excluded.updated_at`,
    userId,
    JSON.stringify(preferences),
    Date.now()
  );
}
