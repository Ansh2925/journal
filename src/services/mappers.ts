import { PAPER_BACKGROUNDS } from '@/document/constants';
import {
  DEFAULT_OWNER_PERMISSIONS,
  generateUuid,
} from '@/document/factories';
import {
  CoverStyle,
  CoverType,
  Journal,
  JournalCollaborator,
  JournalMemberRole,
  JournalPage,
  JournalTypeLabel,
  JournalVisibility,
  PageObject,
  PageType,
  PaperBackground,
} from '@/document/types';
import {
  Database,
  ElementDbRow,
  ElementTypeDb,
  JournalDbRow,
  JournalMemberRow,
  JournalSettingsRow,
  Json,
  PageDbRow,
  ProfileRow,
} from '@/types/database';
import { isUuid } from './retry';

interface JournalMetadataJson {
  subtitle?: string;
  journalType?: JournalTypeLabel;
  coverStyle?: CoverStyle;
  coverColor?: string;
  accentColor?: string;
  coverId?: string;
  coverType?: CoverType;
  defaultBackground?: PaperBackground;
}

export function journalToDbInsert(
  journal: Journal,
  ownerId: string
): Database['public']['Tables']['journals']['Insert'] {
  const resolvedCoverType: CoverType =
    journal.coverType ??
    (journal.coverId ? 'preset' : journal.coverImageUri ? 'custom' : 'palette');

  const metadata: JournalMetadataJson = {
    subtitle: journal.subtitle,
    journalType: journal.journalType ?? 'Personal Diary',
    coverStyle: journal.coverStyle,
    coverColor: journal.coverColor,
    accentColor: journal.accentColor,
    coverId: journal.coverId,
    coverType: resolvedCoverType,
    defaultBackground: journal.defaultBackground,
  };

  return {
    id: isUuid(journal.id) ? journal.id : generateUuid(),
    owner_id: ownerId,
    title: journal.title,
    description: journal.subtitle ?? null,
    cover_url: journal.coverImageUri ?? null,
    cover_id: journal.coverId ?? null,
    cover_type: resolvedCoverType,
    visibility:
      journal.visibility ??
      ((journal.collaborators?.length ?? 0) > 0 || journal.isSharedWithMe
        ? 'shared'
        : 'private'),
    metadata: metadata as unknown as Json,
  };
}

export function dbRowToJournal(params: {
  row: JournalDbRow;
  members: JournalMemberRow[];
  profilesById: Record<string, ProfileRow>;
  currentUserId: string;
  pageIds: string[];
  settings?: JournalSettingsRow | null;
}): Journal {
  const { row, members, profilesById, currentUserId, pageIds, settings } = params;
  const meta = ((row.metadata as JournalMetadataJson | null) ?? {});
  const isOwner = row.owner_id === currentUserId;
  const activeMembers = members.filter((m) => (m.status ?? 'active') === 'active');
  const currentMember = activeMembers.find((m) => m.user_id === currentUserId);
  const ownerProfile = profilesById[row.owner_id];

  const collaborators: JournalCollaborator[] = activeMembers
    .filter((m) => m.user_id !== row.owner_id && m.role !== 'owner')
    .map((m) => {
      const p = profilesById[m.user_id];
      return {
        id: m.user_id,
        name: p?.full_name || p?.email || 'Collaborator',
        avatarUrl: p?.avatar_url ?? undefined,
        role: m.role === 'editor' ? 'editor' : 'viewer',
        status: m.status ?? 'active',
        canEditOthers: Boolean(m.can_edit_others),
        canDeleteOthers: Boolean(m.can_delete_others),
        addedAt: Date.parse(m.joined_at) || undefined,
      };
    });

  const currentUserRole: JournalMemberRole = isOwner
    ? 'owner'
    : currentMember?.role === 'editor'
      ? 'editor'
      : 'viewer';

  const canEdit =
    isOwner ||
    (currentMember?.role === 'editor' &&
      (settings?.allow_collaboration ?? true));

  const currentUserPermissions = isOwner
    ? { canEditOthers: true, canDeleteOthers: true }
    : {
        canEditOthers:
          currentMember?.role === 'editor' &&
          (settings?.allow_collaboration ?? true) &&
          Boolean(currentMember.can_edit_others),
        canDeleteOthers:
          currentMember?.role === 'editor' &&
          (settings?.allow_collaboration ?? true) &&
          Boolean(currentMember.can_delete_others),
      };

  const resolvedCoverId = row.cover_id ?? meta.coverId ?? undefined;
  const resolvedCoverType: CoverType =
    (row.cover_type as CoverType | undefined) ??
    meta.coverType ??
    (resolvedCoverId ? 'preset' : row.cover_url ? 'custom' : 'palette');

  return {
    id: row.id,
    title: row.title,
    subtitle: row.description ?? meta.subtitle,
    journalType: meta.journalType ?? 'Personal Diary',
    coverStyle: meta.coverStyle ?? 'pastel',
    coverColor: meta.coverColor ?? '#EED5C8',
    accentColor: meta.accentColor ?? '#C26D53',
    coverId: resolvedCoverId,
    coverType: resolvedCoverType,
    coverImageUri: row.cover_url ?? undefined,
    defaultBackground: meta.defaultBackground ?? PAPER_BACKGROUNDS[0],
    pageIds,
    ownerId: row.owner_id,
    ownerName: ownerProfile?.full_name || ownerProfile?.email || 'Journal Owner',
    ownerAvatarUrl: ownerProfile?.avatar_url ?? undefined,
    visibility: (row.visibility as JournalVisibility) ?? 'private',
    shareCode: row.share_code ?? undefined,
    currentUserRole,
    currentUserPermissions,
    isSharedWithMe: !isOwner,
    sharedBy: !isOwner
      ? {
          id: row.owner_id,
          name: ownerProfile?.full_name || ownerProfile?.email || 'Friend',
          avatarUrl: ownerProfile?.avatar_url ?? undefined,
        }
      : undefined,
    collaborators,
    sharingPermissions: settings
      ? {
          allowCollaboration: settings.allow_collaboration,
          allowEditOthers: settings.can_edit_others,
          allowDeleteOthers: settings.can_delete_others,
        }
      : undefined,
    permissions: isOwner
      ? DEFAULT_OWNER_PERMISSIONS
      : {
          canEdit,
          canRename: false,
          canChangeCover: false,
          canManageSharing: false,
          canDuplicate: false,
          canDelete: false,
        },
    createdAt: Date.parse(row.created_at) || Date.now(),
    updatedAt: Date.parse(row.updated_at) || Date.now(),
  };
}

export function pageToDbInsert(
  page: JournalPage
): Database['public']['Tables']['pages']['Insert'] {
  return {
    id: isUuid(page.id) ? page.id : generateUuid(),
    journal_id: page.journalId,
    title: page.title,
    page_order: page.orderIndex,
    background: page.background as unknown as Json,
    page_type: page.pageType,
    entry_date: page.entryDate,
    dimensions: page.dimensions as unknown as Json,
  };
}

export function dbRowToPage(row: PageDbRow, elementRows: ElementDbRow[]): JournalPage {
  const objects = elementRows
    .map(dbRowToPageObject)
    .sort((a, b) => a.layerOrder - b.layerOrder);

  const pageUpdatedAt = Date.parse(row.updated_at) || 0;
  const maxElementUpdatedAt = elementRows.reduce(
    (max, el) => Math.max(max, Date.parse(el.updated_at) || 0),
    0
  );

  return {
    schemaVersion: 1,
    id: row.id,
    journalId: row.journal_id,
    orderIndex: row.page_order,
    pageType: (row.page_type as PageType) || 'freeform',
    title: row.title,
    entryDate: row.entry_date ?? new Date().toISOString().slice(0, 10),
    background:
      (row.background as unknown as PaperBackground) || PAPER_BACKGROUNDS[0],
    dimensions:
      (row.dimensions as unknown as { width: number; height: number }) || {
        width: 1080,
        height: 1520,
      },
    objects,
    createdAt: Date.parse(row.created_at) || Date.now(),
    updatedAt: Math.max(pageUpdatedAt, maxElementUpdatedAt) || Date.now(),
  };
}

function mapObjectTypeToDb(objectType: PageObject['objectType']): ElementTypeDb {
  if (objectType === 'photo') return 'image';
  return objectType;
}

export function pageObjectToDbRow(
  obj: PageObject,
  pageId: string,
  fallbackUserId: string | null
): Database['public']['Tables']['elements']['Insert'] {
  const creatorId =
    obj.creatorId ??
    (obj.objectType === 'drawing'
      ? obj.content.userId ?? fallbackUserId
      : obj.objectType === 'sticker'
        ? obj.content.creatorId ?? fallbackUserId
        : fallbackUserId);

  const contentPayload = {
    ...(obj.content as unknown as Record<string, unknown>),
    __name: obj.name,
    __opacity: obj.opacity,
    __locked: Boolean(obj.locked),
    __objectType: obj.objectType,
  };

  return {
    id: isUuid(obj.id) ? obj.id : generateUuid(),
    page_id: pageId,
    user_id: isUuid(creatorId) ? creatorId : null,
    type: mapObjectTypeToDb(obj.objectType),
    content: contentPayload as unknown as Json,
    position_x: obj.position.x,
    position_y: obj.position.y,
    width: Math.max(1, obj.dimensions.width),
    height: Math.max(1, obj.dimensions.height),
    rotation: obj.rotation,
    z_index: obj.layerOrder,
  };
}

export function dbRowToPageObject(row: ElementDbRow): PageObject {
  const rawContent = (row.content as unknown as Record<string, unknown>) ?? {};
  const {
    __name,
    __opacity,
    __locked,
    __objectType,
    ...cleanContent
  } = rawContent;

  const resolvedType: PageObject['objectType'] =
    typeof __objectType === 'string'
      ? (__objectType as PageObject['objectType'])
      : row.type === 'image'
        ? 'photo'
        : row.type;

  const base = {
    id: row.id,
    name: typeof __name === 'string' ? __name : undefined,
    creatorId: row.user_id ?? undefined,
    position: { x: row.position_x, y: row.position_y },
    dimensions: { width: row.width, height: row.height },
    rotation: row.rotation,
    layerOrder: row.z_index,
    opacity: typeof __opacity === 'number' ? __opacity : 1,
    locked: Boolean(__locked),
  };

  return {
    ...base,
    objectType: resolvedType,
    content: cleanContent,
  } as unknown as PageObject;
}
