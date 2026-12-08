import { create } from 'zustand';
import {
  createJournal,
  CreateJournalInput,
  createJournalPage,
} from '@/document/factories';
import { Journal, JournalPage, LocalAsset } from '@/document/types';
import {
  deleteLocalAsset,
  importLocalImageAsset,
  listLocalAssets,
} from '@/storage/assetManager';
import {
  deleteJournal,
  getJournalById,
  listJournals,
  saveJournal,
} from '@/storage/journalRepo';
import { deletePage, listPagesByJournal, savePage } from '@/storage/pageRepo';

interface LibraryState {
  journals: Journal[];
  pagesByJournal: Record<string, JournalPage[]>;
  assets: LocalAsset[];
  isLoading: boolean;
  initialized: boolean;
  error: string | null;

  loadLibrary: () => Promise<void>;
  refreshJournal: (journalId: string) => Promise<Journal | null>;
  createNewJournal: (
    input: CreateJournalInput & { initialTemplateId?: string }
  ) => Promise<{ journal: Journal; firstPage: JournalPage }>;
  updateJournalSettings: (journal: Journal) => Promise<void>;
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
  isLoading: false,
  initialized: false,
  error: null,

  loadLibrary: async () => {
    set({ isLoading: true, error: null });
    try {
      const [journals, assets] = await Promise.all([
        listJournals(),
        listLocalAssets(),
      ]);
      set({ journals, assets, isLoading: false, initialized: true });
    } catch (err) {
      set({
        isLoading: false,
        initialized: true,
        error: err instanceof Error ? err.message : 'Failed to load journals',
      });
    }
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
    const journal = createJournal(input);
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

  removeJournal: async (journalId: string) => {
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
    const existing = get().pagesByJournal[journalId] ?? (await listPagesByJournal(journalId));
    const journal = get().journals.find((j) => j.id === journalId);
    const newPage = createJournalPage({
      journalId,
      orderIndex: existing.length,
      background: templateId ? undefined : journal?.defaultBackground,
      templateId,
    });

    await savePage(newPage);
    const updatedPages = [...existing, newPage];

    set((state) => ({
      pagesByJournal: {
        ...state.pagesByJournal,
        [journalId]: updatedPages,
      },
      journals: state.journals.map((j) =>
        j.id === journalId
          ? { ...j, pageIds: updatedPages.map((p) => p.id), updatedAt: newPage.updatedAt }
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
