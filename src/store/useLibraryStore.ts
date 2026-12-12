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
  UserProfile,
} from '@/document/types';
import {
  deleteLocalAsset,
  importLocalImageAsset,
  listLocalAssets,
} from '@/storage/assetManager';
import {
  deleteJournal,
  getJournalById,
  getUserProfile,
  listJournals,
  saveJournal,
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
  isLoading: boolean;
  initialized: boolean;
  error: string | null;

  loadLibrary: () => Promise<void>;
  updateProfile: (profile: UserProfile) => Promise<void>;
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
  leaveSharedJournal: (journalId: string) => Promise<void>;
  removeJournal: (journalId: string) => Promise<void>;

  loadJournalPages: (journalId: string) => Promise<JournalPage[]>;
  createPageInJournal: (journalId: string, templateId?: string) => Promise<JournalPage>;
  removePage: (journalId: string, pageId: string) => Promise<void>;

  loadAssets: (journalId?: string) => Promise<void>;
  importPhotoAsset: (params: {
    journalId: string;
    sourceUri: string;
    width: number;
    height: number;
    mimeType?: string;
  }) => Promise<LocalAsset>;
  removeAsset: (assetId: string) => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  journals: [],
  pagesByJournal: {},
  assets: [],
  userProfile: INITIAL_PROFILE,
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
      const [journals, assets, userProfile] = await Promise.all([
        listJournals(),
        listLocalAssets(),
        getUserProfile(preferredId),
      ]);
      set({
        journals,
        assets,
        userProfile,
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
    const journal = await getJournalById(journalId);
    if (!journal) return null;
    set((state) => {
      const exists = state.journals.some((j) => j.id === journalId);
      const journals = exists
        ? state.journals.map((j) => (j.id === journalId ? journal : j))
        : [journal, ...state.journals];
      return { journals };
    });
    return journal;
  },

  createNewJournal: async (input) => {
    const profile = get().userProfile;
    const journal = createJournal({
      ...input,
      ownerId: input.ownerId ?? profile.id,
      ownerName: input.ownerName ?? profile.displayName,
    });
    const firstPage = createJournalPage({
      journalId: journal.id,
      orderIndex: 0,
      title: 'First Page',
      background: journal.defaultBackground,
      templateId: input.initialTemplateId,
    });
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

    const clonedJournal: Journal = {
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

    await saveJournal(clonedJournal);
    for (const page of clonedPages) {
      await savePage(page);
    }

    set((state) => ({
      journals: [clonedJournal, ...state.journals],
      pagesByJournal: {
        ...state.pagesByJournal,
        [clonedJournalId]: clonedPages,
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

  leaveSharedJournal: async (journalId: string) => {
    const target = get().journals.find((j) => j.id === journalId);
    if (!target || !target.isSharedWithMe) return;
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
    const pages = await listPagesByJournal(journalId);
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
    const newPage = createJournalPage({
      journalId,
      orderIndex: existing.length,
      background: templateId ? undefined : journal?.defaultBackground,
      templateId,
    });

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

  removePage: async (journalId: string, pageId: string) => {
    await deletePage(pageId, journalId);
    const remaining = (get().pagesByJournal[journalId] ?? []).filter(
      (p) => p.id !== pageId
    );

    const reindexed = remaining.map((page, index) => ({
      ...page,
      orderIndex: index,
    }));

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
    set((state) => ({
      assets: [asset, ...state.assets],
    }));
    return asset;
  },

  removeAsset: async (assetId: string) => {
    await deleteLocalAsset(assetId);
    set((state) => ({
      assets: state.assets.filter((a) => a.id !== assetId),
    }));
  },
}));
