import { create } from 'zustand';
import { clonePageObject } from '@/document/factories';
import {
  findOverlappingObjects,
  moveObjectBackward,
  moveObjectForward,
  moveObjectToBack,
  moveObjectToFront,
  normalizeLayerOrder,
  reorderObjectsByTopToBottomIds,
} from '@/document/layers';
import { getTemplateById } from '@/document/templates';
import {
  Dimensions,
  JournalPage,
  PageObject,
  PaperBackground,
  Position,
} from '@/document/types';
import { getPageById, savePage, savePageDraft } from '@/storage/pageRepo';

export type EditorToolSheet =
  | 'none'
  | 'text'
  | 'stickers'
  | 'decorative'
  | 'paper'
  | 'templates'
  | 'layers';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const MAX_HISTORY = 30;
let draftTimer: ReturnType<typeof setTimeout> | null = null;

function clearDraftTimer(): void {
  if (draftTimer) {
    clearTimeout(draftTimer);
    draftTimer = null;
  }
}

interface EditorState {
  activePage: JournalPage | null;
  selectedObjectId: string | null;
  past: JournalPage[];
  future: JournalPage[];
  isLoading: boolean;
  isDirty: boolean;
  saveStatus: SaveStatus;
  hasRecoveredDraft: boolean;
  activeToolSheet: EditorToolSheet;

  openPage: (pageId: string) => Promise<void>;
  selectObject: (objectId: string | null) => void;
  setActiveToolSheet: (sheet: EditorToolSheet) => void;
  dismissRecoveryNotice: () => void;

  updatePageTitle: (title: string) => void;
  updateBackground: (background: PaperBackground) => void;
  addObject: (object: PageObject) => void;
  updateObject: (objectId: string, updater: (obj: PageObject) => PageObject) => void;
  commitHistoryCheckpoint: () => void;
  updateObjectSilent: (
    objectId: string,
    updater: (obj: PageObject) => PageObject
  ) => void;
  replaceObjectsSilent: (objects: PageObject[]) => void;
  replaceObjectsWithHistory: (objects: PageObject[]) => void;
  updateObjectTransform: (
    objectId: string,
    transform: { position: Position; dimensions: Dimensions; rotation: number }
  ) => void;
  duplicateObject: (objectId: string) => void;
  deleteObject: (objectId: string) => void;
  bringForward: (objectId: string) => void;
  sendBackward: (objectId: string) => void;
  bringToFront: (objectId: string) => void;
  sendToBack: (objectId: string) => void;
  reorderObjects: (orderedIdsTopToBottom: string[]) => void;
  toggleLockObject: (objectId: string) => void;
  renameObject: (objectId: string, name: string) => void;
  cycleOverlappingSelection: () => void;
  applyTemplate: (templateId: string) => void;

  undo: () => void;
  redo: () => void;
  commitSave: () => Promise<JournalPage | null>;
  flushDraft: () => Promise<void>;
  closeEditor: () => Promise<void>;
}

export const useEditorStore = create<EditorState>((set, get) => {
  function commitMutation(nextPage: JournalPage, nextSelectedId?: string | null) {
    const current = get().activePage;
    if (!current) return;

    const updatedPage: JournalPage = {
      ...nextPage,
      objects: normalizeLayerOrder(nextPage.objects),
      updatedAt: Date.now(),
    };

    const nextPast = [...get().past, current].slice(-MAX_HISTORY);

    set({
      activePage: updatedPage,
      selectedObjectId:
        nextSelectedId !== undefined ? nextSelectedId : get().selectedObjectId,
      past: nextPast,
      future: [],
      isDirty: true,
      saveStatus: 'idle',
    });

    clearDraftTimer();
    draftTimer = setTimeout(() => {
      const latest = get().activePage;
      if (latest && get().isDirty) {
        void savePageDraft(latest);
      }
    }, 800);
  }

  return {
    activePage: null,
    selectedObjectId: null,
    past: [],
    future: [],
    isLoading: false,
    isDirty: false,
    saveStatus: 'idle',
    hasRecoveredDraft: false,
    activeToolSheet: 'none',

    openPage: async (pageId: string) => {
      clearDraftTimer();
      set({ isLoading: true, selectedObjectId: null, activeToolSheet: 'none' });
      const loaded = await getPageById(pageId);
      if (!loaded) {
        set({ activePage: null, isLoading: false, isDirty: false });
        return;
      }

      const initialPage =
        loaded.hasRecoverableDraft && loaded.draftPage ? loaded.draftPage : loaded.page;

      set({
        activePage: initialPage,
        past: [],
        future: [],
        isLoading: false,
        isDirty: loaded.hasRecoverableDraft,
        saveStatus: loaded.hasRecoverableDraft ? 'idle' : 'saved',
        hasRecoveredDraft: loaded.hasRecoverableDraft,
      });
    },

    selectObject: (objectId) => set({ selectedObjectId: objectId }),

    setActiveToolSheet: (sheet) => set({ activeToolSheet: sheet }),

    dismissRecoveryNotice: () => set({ hasRecoveredDraft: false }),

    updatePageTitle: (title) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({ ...current, title });
    },

    updateBackground: (background) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({ ...current, background });
    },

    addObject: (object) => {
      const current = get().activePage;
      if (!current) return;
      const maxLayer = current.objects.reduce(
        (max, item) => Math.max(max, item.layerOrder),
        0
      );
      const positioned: PageObject = {
        ...object,
        layerOrder: maxLayer + 1,
      };
      commitMutation(
        {
          ...current,
          objects: [...current.objects, positioned],
        },
        positioned.id
      );
    },

    updateObject: (objectId, updater) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: current.objects.map((obj) => (obj.id === objectId ? updater(obj) : obj)),
      });
    },

    commitHistoryCheckpoint: () => {
      const current = get().activePage;
      if (!current) return;
      set({
        past: [...get().past, current].slice(-MAX_HISTORY),
        future: [],
      });
    },

    updateObjectSilent: (objectId, updater) => {
      const current = get().activePage;
      if (!current) return;
      const updatedPage: JournalPage = {
        ...current,
        objects: current.objects.map((obj) => (obj.id === objectId ? updater(obj) : obj)),
        updatedAt: Date.now(),
      };
      set({
        activePage: updatedPage,
        isDirty: true,
        saveStatus: 'idle',
      });
      clearDraftTimer();
      draftTimer = setTimeout(() => {
        const latest = get().activePage;
        if (latest && get().isDirty) {
          void savePageDraft(latest);
        }
      }, 800);
    },

    replaceObjectsSilent: (objects) => {
      const current = get().activePage;
      if (!current) return;
      const updatedPage: JournalPage = {
        ...current,
        objects: normalizeLayerOrder(objects),
        updatedAt: Date.now(),
      };
      set({
        activePage: updatedPage,
        isDirty: true,
        saveStatus: 'idle',
      });
      clearDraftTimer();
      draftTimer = setTimeout(() => {
        const latest = get().activePage;
        if (latest && get().isDirty) {
          void savePageDraft(latest);
        }
      }, 800);
    },

    replaceObjectsWithHistory: (objects) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({ ...current, objects }, null);
    },

    updateObjectTransform: (objectId, transform) => {
      const current = get().activePage;
      if (!current) return;
      const target = current.objects.find((obj) => obj.id === objectId);
      if (!target || target.locked) return;
      commitMutation({
        ...current,
        objects: current.objects.map((obj) =>
          obj.id === objectId
            ? {
                ...obj,
                position: transform.position,
                dimensions: transform.dimensions,
                rotation: transform.rotation,
              }
            : obj
        ),
      });
    },

    duplicateObject: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      const source = current.objects.find((o) => o.id === objectId);
      if (!source) return;
      const maxLayer = current.objects.reduce(
        (max, item) => Math.max(max, item.layerOrder),
        0
      );
      const copy = clonePageObject(source, maxLayer + 1);
      commitMutation(
        {
          ...current,
          objects: [...current.objects, copy],
        },
        copy.id
      );
    },

    deleteObject: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      const nextSelected =
        get().selectedObjectId === objectId ? null : get().selectedObjectId;
      commitMutation(
        {
          ...current,
          objects: current.objects.filter((obj) => obj.id !== objectId),
        },
        nextSelected
      );
    },

    bringForward: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: moveObjectForward(current.objects, objectId),
      });
    },

    sendBackward: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: moveObjectBackward(current.objects, objectId),
      });
    },

    bringToFront: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: moveObjectToFront(current.objects, objectId),
      });
    },

    sendToBack: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: moveObjectToBack(current.objects, objectId),
      });
    },

    reorderObjects: (orderedIdsTopToBottom) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: reorderObjectsByTopToBottomIds(
          current.objects,
          orderedIdsTopToBottom
        ),
      });
    },

    toggleLockObject: (objectId) => {
      const current = get().activePage;
      if (!current) return;
      commitMutation({
        ...current,
        objects: current.objects.map((obj) =>
          obj.id === objectId ? { ...obj, locked: !obj.locked } : obj
        ),
      });
    },

    renameObject: (objectId, name) => {
      const current = get().activePage;
      if (!current) return;
      const trimmed = name.trim();
      commitMutation({
        ...current,
        objects: current.objects.map((obj) =>
          obj.id === objectId
            ? { ...obj, name: trimmed.length > 0 ? trimmed : undefined }
            : obj
        ),
      });
    },

    cycleOverlappingSelection: () => {
      const { activePage, selectedObjectId } = get();
      if (!activePage || !selectedObjectId) return;
      const overlapping = findOverlappingObjects(
        activePage.objects,
        selectedObjectId
      );
      if (overlapping.length <= 1) return;
      const idx = overlapping.findIndex((o) => o.id === selectedObjectId);
      const next = overlapping[(idx + 1) % overlapping.length];
      set({ selectedObjectId: next.id });
    },

    applyTemplate: (templateId) => {
      const current = get().activePage;
      const template = getTemplateById(templateId);
      if (!current || !template) return;
      commitMutation(
        {
          ...current,
          pageType: template.pageType,
          background: template.background,
          objects: template.createObjects(),
        },
        null
      );
    },

    undo: () => {
      const { past, activePage, future } = get();
      if (past.length === 0 || !activePage) return;
      const previous = past[past.length - 1];
      set({
        activePage: previous,
        past: past.slice(0, -1),
        future: [activePage, ...future].slice(0, MAX_HISTORY),
        selectedObjectId: null,
        isDirty: true,
        saveStatus: 'idle',
      });
    },

    redo: () => {
      const { past, activePage, future } = get();
      if (future.length === 0 || !activePage) return;
      const next = future[0];
      set({
        activePage: next,
        past: [...past, activePage].slice(-MAX_HISTORY),
        future: future.slice(1),
        selectedObjectId: null,
        isDirty: true,
        saveStatus: 'idle',
      });
    },

    commitSave: async () => {
      clearDraftTimer();
      const page = get().activePage;
      if (!page) return null;
      set({ saveStatus: 'saving' });
      try {
        await savePage(page);
        set({ isDirty: false, saveStatus: 'saved', hasRecoveredDraft: false });
        return page;
      } catch {
        set({ saveStatus: 'error' });
        return null;
      }
    },

    flushDraft: async () => {
      clearDraftTimer();
      const { activePage, isDirty } = get();
      if (activePage && isDirty) {
        await savePageDraft(activePage);
      }
    },

    closeEditor: async () => {
      clearDraftTimer();
      const { activePage, isDirty } = get();
      if (activePage && isDirty) {
        await savePage(activePage);
      }
      set({
        activePage: null,
        selectedObjectId: null,
        past: [],
        future: [],
        isDirty: false,
        saveStatus: 'idle',
        hasRecoveredDraft: false,
        activeToolSheet: 'none',
      });
    },
  };
});
