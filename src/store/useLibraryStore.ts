import { create } from 'zustand';
import {
  createJournal,
  CreateJournalInput,
  createJournalPage,
  DEFAULT_OWNER_PERMISSIONS,
  generateId,
} from '@/document/factories';
import {
  Journal,
  JournalCollaborator,
  JournalPage,
  LocalAsset,
  UserPreferences,
  UserProfile,
} from '@/document/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import { releaseMyJournalElementLocksRemote } from '@/services/elementLockService';
import {
  createJournalRemote,
  deleteJournalRemote,
  fetchAccessibleJournalsRemote,
  fetchJournalByIdRemote,
  removeJournalMemberRemote,
  shareJournalWithUserRemote,
  updateJournalRemote,
} from '@/services/journalService';
import {
  createPageRemote,
  deletePageRemote,
  fetchPagesByJournalRemote,
  reorderPagesRemote,
} from '@/services/pageService';
import { uploadImageToBucket } from '@/services/storageService';
import { isUuid } from '@/services/retry';
import {
  deleteLocalAsset,
  getPhotoFileName,
  importLocalImageAsset,
  listLocalAssets,
} from '@/storage/assetManager';
import {
  DEFAULT_USER_PREFERENCES,
  deleteJournal,
  getJournalById,
  getUserPreferences,
  getUserProfile,
  listJournals,
  saveJournal,
  saveUserPreferences,
  saveUserProfile,
} from '@/storage/journalRepo';
import { updateAuthUserDisplayName } from '@/storage/authRepo';
import { deletePage, listPagesByJournal, savePage } from '@/storage/pageRepo';

const INITIAL_PROFILE: UserProfile = {
  id: 'local-user',
  displayName: 'Journal Owner',
  avatarColor: '#F0A3BF',
};

interface LibraryState {
  journals: Journal[];
  pagesByJournal: Record<string, JournalPage[]>;
  assets: LocalAsset[];
  userProfile: UserProfile;
  preferences: UserPreferences;
  isLoading: boolean;
  initialized: boolean;
  error: string | null;

  loadLibrary: () => Promise<void>;
  updateProfile: (profile: UserProfile) => Promise<void>;
  updatePreferences: (next: Partial<UserPreferences>) => Promise<void>;
  clearSessionState: () => void;
  refreshJournal: (journalId: string) => Promise<Journal | null>;
  createNewJournal: (
    input: CreateJournalInput & { initialTemplateId?: string }
  ) => Promise<{ journal: Journal; firstPage: JournalPage }>;
  updateJournalSettings: (journal: Journal) => Promise<void>;
  renameJournal: (journalId: string, title: string) => Promise<void>;
  duplicateJournal: (journalId: string) => Promise<Journal | null>;
  updateJournalCollaborators: (
    journalId: string,
    collaborators: JournalCollaborator[]
  ) => Promise<void>;
  shareJournalWithEmail: (
    journalId: string,
    email: string,
    role: 'editor' | 'viewer'
  ) => Promise<JournalCollaborator | null>;
  removeMemberFromJournal: (journalId: string, memberId: string) => Promise<void>;
  leaveSharedJournal: (journalId: string) => Promise<void>;
  removeJournal: (journalId: string) => Promise<void>;

  loadJournalPages: (journalId: string) => Promise<JournalPage[]>;
  createPageInJournal: (journalId: string, templateId?: string) => Promise<JournalPage>;
  reorderJournalPages: (journalId: string, orderedPageIds: string[]) => Promise<void>;
  removePage: (journalId: string, pageId: string) => Promise<void>;

  loadAssets: (journalId?: string) => Promise<void>;
  importPhotoAsset: (params: {
    journalId: string;
    sourceUri: string;
    width: number;
    height: number;
    mimeType?: string;
  }) => Promise<LocalAsset>;
  registerHydratedAsset: (asset: LocalAsset) => void;
  removeAsset: (assetId: string) => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  journals: [],
  pagesByJournal: {},
  assets: [],
  userProfile: INITIAL_PROFILE,
  preferences: DEFAULT_USER_PREFERENCES,
  isLoading: false,
  initialized: false,
  error: null,

  loadLibrary: async () => {
    set({ isLoading: true, error: null });
    try {
      const currentProfile = get().userProfile;
      const preferredId =
        currentProfile.id && currentProfile.id !== 'local-user'
          ? currentProfile.id
          : undefined;

      const [localJournals, assets, storedProfile] = await Promise.all([
        listJournals(),
        listLocalAssets(),
        getUserProfile(preferredId),
      ]);
      const userProfile: UserProfile =
        preferredId && isSupabaseConfigured()
          ? {
              ...storedProfile,
              ...currentProfile,
              id: preferredId,
            }
          : storedProfile;
      const preferences = await getUserPreferences(userProfile.id);

      let journals = localJournals;
      if (isSupabaseConfigured() && isUuid(userProfile.id)) {
        try {
          const remoteJournals = await fetchAccessibleJournalsRemote(userProfile.id);
          journals = remoteJournals;
          for (const j of remoteJournals) {
            await saveJournal(j);
          }
        } catch {
          // Offline / transient network failure gracefully uses cached SQLite journals
        }
      }

      set({
        journals,
        assets,
        userProfile,
        preferences,
        isLoading: false,
        initialized: true,
      });
    } catch (err) {
      set({
        isLoading: false,
        initialized: true,
        error: err instanceof Error ? err.message : 'Failed to load journals',
      });
    }
  },

  updatePreferences: async (partial) => {
    const current = get().preferences;
    const next: UserPreferences = { ...current, ...partial };
    const userId = get().userProfile.id;
    await saveUserPreferences(userId, next);
    set({ preferences: next });
  },

  clearSessionState: () => {
    set({
      journals: [],
      pagesByJournal: {},
      assets: [],
      userProfile: INITIAL_PROFILE,
      preferences: DEFAULT_USER_PREFERENCES,
      initialized: false,
      error: null,
    });
  },

  updateProfile: async (profile: UserProfile) => {
    const clean: UserProfile = {
      ...profile,
      displayName: profile.displayName.trim() || INITIAL_PROFILE.displayName,
    };
    await saveUserProfile(clean);
    await updateAuthUserDisplayName(clean.id, clean.displayName);

    // Keep owned journals' ownerName synced in state and SQLite
    const owned = get().journals.filter(
      (j) => !j.isSharedWithMe && (j.ownerId ?? clean.id) === clean.id
    );
    const updatedJournals = get().journals.map((j) =>
      !j.isSharedWithMe && (j.ownerId ?? clean.id) === clean.id
        ? { ...j, ownerName: clean.displayName }
        : j
    );
    for (const journal of owned) {
      await saveJournal({ ...journal, ownerName: clean.displayName });
    }
    set({ userProfile: clean, journals: updatedJournals });
  },

  refreshJournal: async (journalId: string) => {
    const profileId = get().userProfile.id;
    let journal: Journal | null = null;
    if (isSupabaseConfigured() && isUuid(profileId) && isUuid(journalId)) {
      try {
        journal = await fetchJournalByIdRemote(journalId, profileId);
        if (journal) await saveJournal(journal);
      } catch {
        journal = null;
      }
    }
    if (!journal) {
      journal = await getJournalById(journalId);
    }
    if (!journal) return null;
    set((state) => {
      const exists = state.journals.some((j) => j.id === journalId);
      const journals = exists
        ? state.journals.map((j) => (j.id === journalId ? journal! : j))
        : [journal!, ...state.journals];
      return { journals };
    });
    return journal;
  },

  createNewJournal: async (input) => {
    const profile = get().userProfile;
    let journal = createJournal({
      ...input,
      ownerId: input.ownerId ?? profile.id,
      ownerName: input.ownerName ?? profile.displayName,
    });
    let firstPage = createJournalPage({
      journalId: journal.id,
      orderIndex: 0,
      title: 'First Page',
      background: journal.defaultBackground,
      templateId: input.initialTemplateId,
    });

    if (isSupabaseConfigured() && isUuid(profile.id)) {
      journal = await createJournalRemote(journal, profile.id);
      if (input.visibility === 'shared') {
        journal = {
          ...journal,
          visibility: 'shared',
          sharingPermissions: {
            allowCollaboration: true,
            allowEditOthers: false,
            allowDeleteOthers: false,
          },
        };
      }
      firstPage = { ...firstPage, journalId: journal.id };
      firstPage = await createPageRemote(firstPage, profile.id);
    }

    journal.pageIds = [firstPage.id];
    await saveJournal(journal);
    await savePage(firstPage);

    set((state) => ({
      journals: [journal, ...state.journals],
      pagesByJournal: {
        ...state.pagesByJournal,
        [journal.id]: [firstPage],
      },
    }));

    return { journal, firstPage };
  },

  updateJournalSettings: async (journal: Journal) => {
    const updated: Journal = {
      ...journal,
      updatedAt: Date.now(),
    };
    await saveJournal(updated);
    if (isSupabaseConfigured()) {
      await updateJournalRemote(updated);
    }
    set((state) => ({
      journals: state.journals.map((j) => (j.id === updated.id ? updated : j)),
    }));
  },

  renameJournal: async (journalId: string, title: string) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (!target || target.isSharedWithMe || target.permissions?.canRename === false) {
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const updated: Journal = {
      ...target,
      title: cleanTitle,
      updatedAt: Date.now(),
    };
    await saveJournal(updated);
    if (isSupabaseConfigured()) {
      await updateJournalRemote(updated);
    }
    set((state) => ({
      journals: state.journals.map((j) => (j.id === journalId ? updated : j)),
    }));
  },

  duplicateJournal: async (journalId: string) => {
    const source = get().journals.find((j) => j.id === journalId);
    if (!source || source.isSharedWithMe || source.permissions?.canDuplicate === false) {
      return null;
    }

    const sourcePages =
      get().pagesByJournal[journalId] ?? (await listPagesByJournal(journalId));
    const profile = get().userProfile;
    const now = Date.now();
    const clonedJournalId = generateId('jrn');

    const clonedPages: JournalPage[] = sourcePages.map((pg, idx) => ({
      ...pg,
      id: generateId('page'),
      journalId: clonedJournalId,
      orderIndex: idx,
      createdAt: now,
      updatedAt: now,
    }));

      let clonedJournal: Journal = {
      ...source,
      id: clonedJournalId,
      title: `${source.title} (Copy)`,
      pageIds: clonedPages.map((p) => p.id),
      ownerId: profile.id,
      ownerName: profile.displayName,
      isSharedWithMe: false,
      sharedBy: undefined,
      collaborators: [],
      permissions: DEFAULT_OWNER_PERMISSIONS,
      createdAt: now,
      updatedAt: now,
    };

    let syncedPages = clonedPages;
    if (isSupabaseConfigured() && isUuid(profile.id)) {
      clonedJournal = await createJournalRemote(clonedJournal, profile.id);
      syncedPages = await Promise.all(
        clonedPages.map((p) =>
          createPageRemote({ ...p, journalId: clonedJournal.id }, profile.id)
        )
      );
      clonedJournal.pageIds = syncedPages.map((p) => p.id);
    }

    await saveJournal(clonedJournal);
    for (const page of syncedPages) {
      await savePage(page);
    }

    set((state) => ({
      journals: [clonedJournal, ...state.journals],
      pagesByJournal: {
        ...state.pagesByJournal,
        [clonedJournal.id]: syncedPages,
      },
    }));

    return clonedJournal;
  },

  updateJournalCollaborators: async (
    journalId: string,
    collaborators: JournalCollaborator[]
  ) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (
      !target ||
      target.isSharedWithMe ||
      target.permissions?.canManageSharing === false
    ) {
      return;
    }
    const updated: Journal = {
      ...target,
      collaborators,
      updatedAt: Date.now(),
    };
    await saveJournal(updated);
    set((state) => ({
      journals: state.journals.map((j) => (j.id === journalId ? updated : j)),
    }));
  },

  shareJournalWithEmail: async (
    journalId: string,
    email: string,
    role: 'editor' | 'viewer'
  ) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (
      !target ||
      target.isSharedWithMe ||
      target.permissions?.canManageSharing === false
    ) {
      return null;
    }

    const member = isSupabaseConfigured()
      ? await shareJournalWithUserRemote({
          journalId,
          targetEmail: email,
          role,
        })
      : {
          id: generateId('col'),
          name: email.trim(),
          role,
          addedAt: Date.now(),
        };

    const existing = target.collaborators ?? [];
    const nextCollaborators = [
      ...existing.filter((c) => c.id !== member.id),
      member,
    ];
    const updated: Journal = {
      ...target,
      collaborators: nextCollaborators,
      updatedAt: Date.now(),
    };
    await saveJournal(updated);
    set((state) => ({
      journals: state.journals.map((j) => (j.id === journalId ? updated : j)),
    }));
    return member;
  },

  removeMemberFromJournal: async (journalId: string, memberId: string) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (
      !target ||
      target.isSharedWithMe ||
      target.permissions?.canManageSharing === false
    ) {
      return;
    }
    if (isSupabaseConfigured()) {
      await removeJournalMemberRemote(journalId, memberId);
    }
    const updated: Journal = {
      ...target,
      collaborators: (target.collaborators ?? []).filter((c) => c.id !== memberId),
      updatedAt: Date.now(),
    };
    await saveJournal(updated);
    set((state) => ({
      journals: state.journals.map((j) => (j.id === journalId ? updated : j)),
    }));
  },

  leaveSharedJournal: async (journalId: string) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (!target || !target.isSharedWithMe) return;
    if (isSupabaseConfigured()) {
      await releaseMyJournalElementLocksRemote(journalId).catch(() => 0);
      await removeJournalMemberRemote(journalId, get().userProfile.id);
    }
    await deleteJournal(journalId);
    set((state) => {
      const nextPages = { ...state.pagesByJournal };
      delete nextPages[journalId];
      return {
        journals: state.journals.filter((j) => j.id !== journalId),
        pagesByJournal: nextPages,
      };
    });
  },

  removeJournal: async (journalId: string) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (target && (target.isSharedWithMe || target.permissions?.canDelete === false)) {
      return;
    }
    if (isSupabaseConfigured()) {
      await deleteJournalRemote(journalId);
    }
    await deleteJournal(journalId);
    set((state) => {
      const nextPages = { ...state.pagesByJournal };
      delete nextPages[journalId];
      return {
        journals: state.journals.filter((j) => j.id !== journalId),
        pagesByJournal: nextPages,
        assets: state.assets.filter((a) => a.journalId !== journalId),
      };
    });
  },

  loadJournalPages: async (journalId: string) => {
    let pages: JournalPage[] = [];
    if (
      isSupabaseConfigured() &&
      isUuid(get().userProfile.id) &&
      isUuid(journalId)
    ) {
      try {
        pages = await fetchPagesByJournalRemote(journalId);
        for (const p of pages) {
          await savePage(p);
        }
      } catch {
        pages = await listPagesByJournal(journalId);
      }
    } else {
      pages = await listPagesByJournal(journalId);
    }
    set((state) => ({
      pagesByJournal: {
        ...state.pagesByJournal,
        [journalId]: pages,
      },
    }));
    return pages;
  },

  createPageInJournal: async (journalId: string, templateId?: string) => {
    const existing =
      get().pagesByJournal[journalId] ?? (await listPagesByJournal(journalId));
    const journal = get().journals.find((j) => j.id === journalId);
    let newPage = createJournalPage({
      journalId,
      orderIndex: existing.length,
      background: templateId ? undefined : journal?.defaultBackground,
      templateId,
    });

    if (
      isSupabaseConfigured() &&
      isUuid(get().userProfile.id) &&
      isUuid(journalId)
    ) {
      newPage = await createPageRemote(newPage, get().userProfile.id);
    }
    await savePage(newPage);
    const updatedPages = [...existing, newPage];

    if (journal) {
      await saveJournal({
        ...journal,
        pageIds: updatedPages.map((p) => p.id),
        updatedAt: newPage.updatedAt,
      });
    }

    set((state) => ({
      pagesByJournal: {
        ...state.pagesByJournal,
        [journalId]: updatedPages,
      },
      journals: state.journals.map((j) =>
        j.id === journalId
          ? {
              ...j,
              pageIds: updatedPages.map((p) => p.id),
              updatedAt: newPage.updatedAt,
            }
          : j
      ),
    }));

    return newPage;
  },

  reorderJournalPages: async (journalId: string, orderedPageIds: string[]) => {
    const pages = get().pagesByJournal[journalId] ?? [];
    const pageMap = new Map(pages.map((p) => [p.id, p]));
    const reindexed = orderedPageIds
      .map((id) => pageMap.get(id))
      .filter((p): p is JournalPage => Boolean(p))
      .map((page, index) => ({ ...page, orderIndex: index }));

    if (isSupabaseConfigured()) {
      await reorderPagesRemote(reindexed.map((p) => p.id));
    }
    for (const p of reindexed) {
      await savePage(p);
    }
    set((state) => ({
      pagesByJournal: {
        ...state.pagesByJournal,
        [journalId]: reindexed,
      },
    }));
  },

  removePage: async (journalId: string, pageId: string) => {
    if (isSupabaseConfigured()) {
      await deletePageRemote(pageId);
    }
    await deletePage(pageId, journalId);
    const remaining = (get().pagesByJournal[journalId] ?? []).filter(
      (p) => p.id !== pageId
    );

    const reindexed = remaining.map((page, index) => ({
      ...page,
      orderIndex: index,
    }));

    if (isSupabaseConfigured()) {
      await reorderPagesRemote(reindexed.map((p) => p.id));
    }
    for (const page of reindexed) {
      await savePage(page);
    }

    set((state) => ({
      pagesByJournal: {
        ...state.pagesByJournal,
        [journalId]: reindexed,
      },
      journals: state.journals.map((j) =>
        j.id === journalId
          ? { ...j, pageIds: reindexed.map((p) => p.id), updatedAt: Date.now() }
          : j
      ),
    }));
  },

  loadAssets: async (journalId?: string) => {
    const assets = await listLocalAssets(journalId);
    set({ assets });
  },

  importPhotoAsset: async (params) => {
    const asset = await importLocalImageAsset(params);
    if (
      isSupabaseConfigured() &&
      isUuid(get().userProfile.id) &&
      isUuid(params.journalId)
    ) {
      const fileName = getPhotoFileName(asset.id, asset.relativePath);
      void uploadImageToBucket({
        bucket: 'journal-images',
        ownerFolderId: params.journalId,
        localUri: params.sourceUri,
        mimeType: params.mimeType,
        fileName,
      }).catch(() => {
        // Keep local asset working offline if remote upload fails transiently
      });
    }
    set((state) => ({
      assets: [asset, ...state.assets],
    }));
    return asset;
  },

  registerHydratedAsset: (asset) => {
    set((state) => {
      const idx = state.assets.findIndex((item) => item.id === asset.id);
      if (idx === -1) {
        return { assets: [asset, ...state.assets] };
      }
      const next = [...state.assets];
      next[idx] = asset;
      return { assets: next };
    });
  },

  removeAsset: async (assetId: string) => {
    await deleteLocalAsset(assetId);
    set((state) => ({
      assets: state.assets.filter((a) => a.id !== assetId),
    }));
  },
}));
