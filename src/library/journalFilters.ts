import { Journal, JournalPermissions } from '@/document/types';

export type HomeJournalScope = 'all' | 'my' | 'shared';

export interface FriendCategoryTab {
  id: string; // 'all' or sharer user id/key
  label: string; // 'All' or friend's display name
  sharerId?: string;
}

const DEFAULT_SHARED_PERMISSIONS: JournalPermissions = {
  canEdit: true,
  canRename: false,
  canChangeCover: false,
  canManageSharing: false,
  canDuplicate: false,
  canDelete: false,
};

const DEFAULT_OWNED_PERMISSIONS: JournalPermissions = {
  canEdit: true,
  canRename: true,
  canChangeCover: true,
  canManageSharing: true,
  canDuplicate: true,
  canDelete: true,
};

/**
 * Checks whether the current user owns a journal (and it wasn't shared with them).
 */
export function isJournalOwner(journal: Journal, currentUserId: string): boolean {
  if (journal.isSharedWithMe) return false;
  if (!journal.ownerId) return true;
  return journal.ownerId === currentUserId;
}

export function getEffectivePermissions(
  journal: Journal,
  currentUserId: string
): JournalPermissions {
  if (journal.permissions) return journal.permissions;
  return isJournalOwner(journal, currentUserId)
    ? DEFAULT_OWNED_PERMISSIONS
    : DEFAULT_SHARED_PERMISSIONS;
}

/**
 * Filters out any journals the current user neither owns nor has shared access to.
 */
export function getAccessibleJournals(
  journals: Journal[],
  currentUserId: string
): Journal[] {
  return journals.filter(
    (j) =>
      isJournalOwner(j, currentUserId) ||
      Boolean(j.isSharedWithMe) ||
      Boolean(j.collaborators?.some((c) => c.id === currentUserId))
  );
}

/**
 * Builds the dynamic category tabs: always ['All'] first, followed by unique
 * friend names who shared journals with the current user.
 * When no shared journals exist, returns only [{ id: 'all', label: 'All' }].
 */
export function buildFriendCategoryTabs(
  accessibleJournals: Journal[]
): FriendCategoryTab[] {
  const tabs: FriendCategoryTab[] = [{ id: 'all', label: 'All' }];
  const seenKeys = new Set<string>();

  for (const journal of accessibleJournals) {
    if (!journal.isSharedWithMe || !journal.sharedBy?.name) continue;
    const sharerName = journal.sharedBy.name.trim();
    if (!sharerName) continue;
    const key = (journal.sharedBy.id || sharerName).toLowerCase();
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    tabs.push({
      id: key,
      label: sharerName,
      sharerId: journal.sharedBy.id,
    });
  }

  return tabs;
}

/**
 * Filters accessible journals by selected category tab and search query
 * matching journal title, subtitle, journalType, ownerName, sharer name, or collaborator names.
 */
export function filterJournals(params: {
  journals: Journal[];
  currentUserId: string;
  selectedTabId: string;
  searchQuery: string;
  scope?: HomeJournalScope;
  onlySharedWithMe?: boolean;
}): Journal[] {
  const accessible = getAccessibleJournals(params.journals, params.currentUserId);
  const query = params.searchQuery.trim().toLowerCase();
  const effectiveScope: HomeJournalScope = params.onlySharedWithMe
    ? 'shared'
    : params.scope ?? 'all';

  return accessible.filter((journal) => {
    if (effectiveScope === 'shared' && !journal.isSharedWithMe) {
      return false;
    }
    if (effectiveScope === 'my' && journal.isSharedWithMe) {
      return false;
    }

    if (params.selectedTabId !== 'all') {
      const sharerKey = (
        journal.sharedBy?.id ||
        journal.sharedBy?.name ||
        ''
      )
        .trim()
        .toLowerCase();
      if (!journal.isSharedWithMe || sharerKey !== params.selectedTabId) {
        return false;
      }
    }

    if (!query) return true;

    const haystacks: string[] = [
      journal.title,
      journal.subtitle ?? '',
      journal.journalType ?? '',
      journal.ownerName ?? '',
      journal.sharedBy?.name ?? '',
      ...(journal.collaborators ?? []).map((c) => c.name),
    ];

    return haystacks.some((text) => text.toLowerCase().includes(query));
  });
}
