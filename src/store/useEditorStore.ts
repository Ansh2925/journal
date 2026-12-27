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
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  deleteElementRemote,
  fetchPageByIdRemote,
  syncPageElementsRemote,
  upsertSingleElementRemote,
} from '@/services/pageService';
import { isUuid } from '@/services/retry';
import { getPageById, savePage, savePageDraft } from '@/storage/pageRepo';
import { useLibraryStore } from '@/store/useLibraryStore';

export type EditorToolSheet =
  | 'none'
  | 'text'
  | 'stickers'
  | 'decorative'
  | 'paper'
  | 'templates'
  | 'layers';

export type TextInteractionState = 'unselected' | 'selected' | 'editing';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export function resolveTextInteractionState(
  objectId: string | null | undefined,
  selectedObjectId: string | null,
  editingTextObjectId: string | null
): TextInteractionState {
  if (!objectId || selectedObjectId !== objectId) return 'unselected';
  if (editingTextObjectId === objectId) return 'editing';
  return 'selected';
}

const MAX_HISTORY = 30;
let draftTimer: ReturnType<typeof setTimeout> | null = null;
let openRequestSeq = 0;
let elementMutationSeq = 0;

let pendingVersionById: Record<string, number> = {};
let deletedVersionById: Record<string, number> = {};
const unpushedNewElementIds = new Set<string>();
let activeSyncPromise: Promise<void> | null = null;
let activeSyncKind: 'draft' | 'commit' | null = null;

function clearDraftTimer(): void {
  if (draftTimer) {
    clearTimeout(draftTimer);
    draftTimer = null;
  }
}

function hasObjectChanged(prev: PageObject, next: PageObject): boolean {
  if (prev === next) return false;
  return (
    prev.layerOrder !== next.layerOrder ||
    prev.rotation !== next.rotation ||
    prev.opacity !== next.opacity ||
    Boolean(prev.locked) !== Boolean(next.locked) ||
    prev.name !== next.name ||
    prev.position.x !== next.position.x ||
    prev.position.y !== next.position.y ||
    prev.dimensions.width !== next.dimensions.width ||
    prev.dimensions.height !== next.dimensions.height ||
    prev.content !== next.content
  );
}

function diffObjects(
  prevObjects: readonly PageObject[],
  nextObjects: readonly PageObject[]
): { modifiedIds: string[]; deletedIds: string[] } {
  const prevById = new Map<string, PageObject>();
  for (const obj of prevObjects) {
    prevById.set(obj.id, obj);
  }
  const nextIds = new Set<string>();
  const modifiedIds: string[] = [];
  for (const obj of nextObjects) {
    nextIds.add(obj.id);
    const prev = prevById.get(obj.id);
    if (!prev || hasObjectChanged(prev, obj)) {
      modifiedIds.push(obj.id);
    }
  }
  const deletedIds: string[] = [];
  for (const obj of prevObjects) {
    if (!nextIds.has(obj.id)) {
      deletedIds.push(obj.id);
    }
  }
  return { modifiedIds, deletedIds };
}

function recordElementChanges(
  modifiedIds: readonly string[],
  deletedIds: readonly string[]
): void {
  for (const id of modifiedIds) {
    delete deletedVersionById[id];
    pendingVersionById[id] = ++elementMutationSeq;
  }
  for (const id of deletedIds) {
    delete pendingVersionById[id];
    unpushedNewElementIds.delete(id);
    deletedVersionById[id] = ++elementMutationSeq;
  }
}

function resetTrackedElements(): void {
  pendingVersionById = {};
  deletedVersionById = {};
  unpushedNewElementIds.clear();
}

function reconcileSyncedVersions(
  syncedPending: Record<string, number>,
  syncedDeleted: Record<string, number>
): void {
  for (const [id, ver] of Object.entries(syncedPending)) {
    if (pendingVersionById[id] === ver) {
      delete pendingVersionById[id];
      unpushedNewElementIds.delete(id);
    }
  }
  for (const [id, ver] of Object.entries(syncedDeleted)) {
    if (deletedVersionById[id] === ver) {
      delete deletedVersionById[id];
    }
  }
}

function sameElementIdSet(
  a: readonly PageObject[],
  b: readonly PageObject[]
): boolean {
  if (a.length !== b.length) return false;
  const ids = new Set(a.map((o) => o.id));
  for (const item of b) {
    if (!ids.has(item.id)) return false;
  }
  return true;
}

interface EditorState {
  activePage: JournalPage | null;
  selectedObjectId: string | null;
  editingTextObjectId: string | null;
  textInteractionState: TextInteractionState;
  past: JournalPage[];
  future: JournalPage[];
  isLoading: boolean;
  isDirty: boolean;
  saveStatus: SaveStatus;
  hasRecoveredDraft: boolean;
  activeToolSheet: EditorToolSheet;
  pendingElementIds: string[];
  deletedElementIds: string[];

  openPage: (pageId: string) => Promise<void>;
  applyRemotePagePatch: (patch: Partial<JournalPage>) => void;
  applyRemoteElementUpsert: (incomingObj: PageObject) => void;
  applyRemoteElementDelete: (deletedId: string) => void;
  reconcilePageWithRemote: (pageId: string) => Promise<void>;
  selectObject: (objectId: string | null) => void;
  startEditingText: (objectId: string) => void;
  finishEditingText: (options?: { preserveSelection?: boolean }) => void;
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
  deleteElementAndSync: (objectId: string) => Promise<{ ok: boolean; error?: string }>;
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
  syncObjectImmediately: (objectId: string) => Promise<boolean>;
  discardPendingElementSync: (elementId: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => {
  async function runSerializedSync(params: {
    kind: 'draft' | 'commit';
    expectedPageId: string;
    recordHistorySnapshots: boolean;
  }): Promise<void> {
    while (activeSyncPromise) {
      const runningKind = activeSyncKind;
      await activeSyncPromise.catch(() => undefined);
      if (params.kind === 'draft' && runningKind === 'commit' && !get().isDirty) {
        return;
      }
    }

    const page = get().activePage;
    if (!page || page.id !== params.expectedPageId) return;
    if (
      !isSupabaseConfigured() ||
      !isUuid(page.id) ||
      !isUuid(page.journalId)
    ) {
      return;
    }

    const snapshotPendingVersions = { ...pendingVersionById };
    const snapshotDeletedVersions = { ...deletedVersionById };
    const snapshotUpdatedAt = page.updatedAt;
    const targetElementIds = Object.keys(snapshotPendingVersions);
    const deletedElementIds = Object.keys(snapshotDeletedVersions);

    const task = (async () => {
      const uid = useLibraryStore.getState().userProfile.id;
      await syncPageElementsRemote({
        page,
        currentUserId: isUuid(uid) ? uid : null,
        recordHistorySnapshots: params.recordHistorySnapshots,
        targetElementIds,
        deletedElementIds,
      });

      reconcileSyncedVersions(snapshotPendingVersions, snapshotDeletedVersions);

      const latest = get();
      if (latest.activePage?.id === page.id) {
        const nextPendingIds = Object.keys(pendingVersionById);
        const nextDeletedIds = Object.keys(deletedVersionById);
        const hasNewerEdits =
          nextPendingIds.length > 0 ||
          nextDeletedIds.length > 0 ||
          latest.activePage.updatedAt > snapshotUpdatedAt;

        set({
          pendingElementIds: nextPendingIds,
          deletedElementIds: nextDeletedIds,
          isDirty: hasNewerEdits,
          saveStatus: hasNewerEdits ? 'idle' : 'saved',
          hasRecoveredDraft: hasNewerEdits ? latest.hasRecoveredDraft : false,
        });
      }
    })();

    activeSyncPromise = task;
    activeSyncKind = params.kind;
    try {
      await task;
    } finally {
      if (activeSyncPromise === task) {
        activeSyncPromise = null;
        activeSyncKind = null;
      }
    }
  }

  function scheduleDraftSync(delayMs: number = 950): void {
    clearDraftTimer();
    draftTimer = setTimeout(() => {
      const latest = get().activePage;
      if (!latest || !get().isDirty) return;
      void savePageDraft(latest);
      // Avoid queuing background draft uploads while an explicit Save/Close is running.
      if (activeSyncKind === 'commit') return;
      void runSerializedSync({
        kind: 'draft',
        expectedPageId: latest.id,
        recordHistorySnapshots: false,
      }).catch(() => {
        // Keep local SQLite draft intact when offline
      });
    }, delayMs);
  }

  function commitMutation(nextPage: JournalPage, nextSelectedId?: string | null) {
    const current = get().activePage;
    if (!current) return;

    const normalizedObjects = normalizeLayerOrder(nextPage.objects);
    const { modifiedIds, deletedIds } = diffObjects(
      current.objects,
      normalizedObjects
    );
    recordElementChanges(modifiedIds, deletedIds);

    const updatedPage: JournalPage = {
      ...nextPage,
      objects: normalizedObjects,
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
      pendingElementIds: Object.keys(pendingVersionById),
      deletedElementIds: Object.keys(deletedVersionById),
    });

    scheduleDraftSync(950);
  }

  async function syncPageFromRemote(
    pageId: string,
    requestId: number,
    cachedPage: JournalPage | null
  ): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const remotePage = await fetchPageByIdRemote(pageId);
      if (requestId !== openRequestSeq) return;

      if (!remotePage) {
        if (!cachedPage) {
          set({ activePage: null, isLoading: false, isDirty: false });
        }
        return;
      }

      if (cachedPage) {
        const state = get();
        if (
          state.activePage?.id !== pageId ||
          state.isDirty ||
          state.hasRecoveredDraft
        ) {
          return;
        }
        if (
          remotePage.updatedAt <= cachedPage.updatedAt &&
          sameElementIdSet(cachedPage.objects, remotePage.objects)
        ) {
          return;
        }
      }

      await savePage(remotePage);
      if (requestId !== openRequestSeq) return;

      const latest = get();
      if (cachedPage && (latest.activePage?.id !== pageId || latest.isDirty || latest.hasRecoveredDraft)) {
        return;
      }

      const nextSelectedId =
        latest.selectedObjectId &&
        remotePage.objects.some((obj) => obj.id === latest.selectedObjectId)
          ? latest.selectedObjectId
          : null;
      const nextEditingId =
        latest.editingTextObjectId &&
        nextSelectedId === latest.editingTextObjectId &&
        remotePage.objects.some((obj) => obj.id === latest.editingTextObjectId)
          ? latest.editingTextObjectId
          : null;

      set({
        activePage: remotePage,
        selectedObjectId: nextSelectedId,
        editingTextObjectId: nextEditingId,
        textInteractionState: resolveTextInteractionState(
          nextSelectedId,
          nextSelectedId,
          nextEditingId
        ),
        past: [],
        future: [],
        isLoading: false,
        isDirty: false,
        saveStatus: 'saved',
        hasRecoveredDraft: false,
      });
    } catch {
      if (!cachedPage && requestId === openRequestSeq) {
        set({ activePage: null, isLoading: false, isDirty: false });
      }
    }
  }

  return {
    activePage: null,
    selectedObjectId: null,
    editingTextObjectId: null,
    textInteractionState: 'unselected',
    past: [],
    future: [],
    isLoading: false,
    isDirty: false,
    saveStatus: 'idle',
    hasRecoveredDraft: false,
    activeToolSheet: 'none',
    pendingElementIds: [],
    deletedElementIds: [],

    openPage: async (pageId: string) => {
      const requestId = ++openRequestSeq;
      clearDraftTimer();
      resetTrackedElements();
      set({
        isLoading: true,
        selectedObjectId: null,
        editingTextObjectId: null,
        textInteractionState: 'unselected',
        activeToolSheet: 'none',
        pendingElementIds: [],
        deletedElementIds: [],
      });

      const loaded = await getPageById(pageId);
      if (requestId !== openRequestSeq) return;

      const hasDraft = Boolean(loaded?.hasRecoverableDraft);
      const cachedPage = loaded
        ? hasDraft && loaded.draftPage
          ? loaded.draftPage
          : loaded.page
        : null;

      if (cachedPage) {
        if (hasDraft && loaded?.page) {
          const { modifiedIds, deletedIds } = diffObjects(
            loaded.page.objects,
            cachedPage.objects
          );
          recordElementChanges(modifiedIds, deletedIds);
        }

        // Render cached SQLite page immediately so canvas & image decoding start at once.
        set({
          activePage: cachedPage,
          past: [],
          future: [],
          isLoading: false,
          isDirty: hasDraft,
          saveStatus: hasDraft ? 'idle' : 'saved',
          hasRecoveredDraft: hasDraft,
          pendingElementIds: Object.keys(pendingVersionById),
          deletedElementIds: Object.keys(deletedVersionById),
        });

        if (!hasDraft && isSupabaseConfigured()) {
          void syncPageFromRemote(pageId, requestId, cachedPage);
        }
        return;
      }

      // Cold-cache fallback (e.g. shared/remote page not yet in SQLite)
      if (!isSupabaseConfigured()) {
        set({ activePage: null, isLoading: false, isDirty: false });
        return;
      }

      await syncPageFromRemote(pageId, requestId, null);
    },

    applyRemotePagePatch: (patch) => {
      set((state) => {
        const current = state.activePage;
        if (!current) return {};
        return {
          activePage: {
            ...current,
            ...patch,
            objects: patch.objects
              ? normalizeLayerOrder(patch.objects)
              : current.objects,
          },
        };
      });
    },

    applyRemoteElementUpsert: (incomingObj) => {
      if (
        deletedVersionById[incomingObj.id] ||
        pendingVersionById[incomingObj.id]
      ) {
        return;
      }

      let pageToPersist: JournalPage | null = null;
      let persistAsClean = false;

      set((state) => {
        const current = state.activePage;
        if (!current) return {};
        const exists = current.objects.some((o) => o.id === incomingObj.id);
        const nextObjects = normalizeLayerOrder(
          exists
            ? current.objects.map((o) =>
                o.id === incomingObj.id ? incomingObj : o
              )
            : [...current.objects, incomingObj]
        );
        const nextPage: JournalPage = {
          ...current,
          objects: nextObjects,
        };
        pageToPersist = nextPage;
        persistAsClean =
          Object.keys(pendingVersionById).length === 0 &&
          Object.keys(deletedVersionById).length === 0;
        return { activePage: nextPage };
      });

      if (pageToPersist) {
        void (persistAsClean
          ? savePage(pageToPersist)
          : savePageDraft(pageToPersist));
      }
    },

    applyRemoteElementDelete: (deletedId) => {
      if (unpushedNewElementIds.has(deletedId)) {
        return;
      }

      delete pendingVersionById[deletedId];
      delete deletedVersionById[deletedId];
      unpushedNewElementIds.delete(deletedId);

      let pageToPersist: JournalPage | null = null;
      let persistAsClean = false;

      set((state) => {
        const current = state.activePage;
        if (!current) return {};

        const hadInPage = current.objects.some((o) => o.id === deletedId);
        const nextObjects = hadInPage
          ? current.objects.filter((o) => o.id !== deletedId)
          : current.objects;
        const nextPast = state.past.map((snap) =>
          snap.objects.some((o) => o.id === deletedId)
            ? { ...snap, objects: snap.objects.filter((o) => o.id !== deletedId) }
            : snap
        );
        const nextFuture = state.future.map((snap) =>
          snap.objects.some((o) => o.id === deletedId)
            ? { ...snap, objects: snap.objects.filter((o) => o.id !== deletedId) }
            : snap
        );

        const nextPendingIds = Object.keys(pendingVersionById);
        const nextDeletedIds = Object.keys(deletedVersionById);
        const hasLocalChanges =
          nextPendingIds.length > 0 || nextDeletedIds.length > 0;

        const clearedSelection =
          state.selectedObjectId === deletedId ||
          state.editingTextObjectId === deletedId;

        const nextPage: JournalPage = hadInPage
          ? {
              ...current,
              objects: nextObjects,
              updatedAt: Date.now(),
            }
          : current;

        if (hadInPage) {
          pageToPersist = nextPage;
          persistAsClean = !hasLocalChanges;
        }

        return {
          activePage: nextPage,
          past: nextPast,
          future: nextFuture,
          pendingElementIds: nextPendingIds,
          deletedElementIds: nextDeletedIds,
          isDirty: hasLocalChanges,
          ...(clearedSelection
            ? {
                selectedObjectId: null,
                editingTextObjectId: null,
                textInteractionState: 'unselected' as TextInteractionState,
              }
            : {}),
        };
      });

      if (pageToPersist) {
        void (persistAsClean
          ? savePage(pageToPersist)
          : savePageDraft(pageToPersist));
      }
    },

    reconcilePageWithRemote: async (pageId: string) => {
      if (
        !isSupabaseConfigured() ||
        !isUuid(pageId) ||
        get().activePage?.id !== pageId
      ) {
        return;
      }

      const startSeq = openRequestSeq;
      while (activeSyncPromise) {
        await activeSyncPromise.catch(() => undefined);
      }
      if (openRequestSeq !== startSeq || get().activePage?.id !== pageId) {
        return;
      }

      try {
        const remotePage = await fetchPageByIdRemote(pageId);
        if (
          !remotePage ||
          openRequestSeq !== startSeq ||
          get().activePage?.id !== pageId
        ) {
          return;
        }

        let pageToPersist: JournalPage | null = null;
        let persistAsClean = false;

        set((state) => {
          const current = state.activePage;
          if (!current || current.id !== pageId) return {};

          const localById = new Map(current.objects.map((o) => [o.id, o]));
          const remoteById = new Map(remotePage.objects.map((o) => [o.id, o]));

          const reconciledObjects: PageObject[] = [];
          for (const remoteObj of remotePage.objects) {
            if (deletedVersionById[remoteObj.id]) {
              continue;
            }
            if (pendingVersionById[remoteObj.id]) {
              const localVersion = localById.get(remoteObj.id);
              if (localVersion) {
                reconciledObjects.push(localVersion);
                continue;
              }
            }
            reconciledObjects.push(remoteObj);
          }

          // Preserve unpushed brand-new local objects not yet inserted on server
          for (const localObj of current.objects) {
            if (
              !remoteById.has(localObj.id) &&
              unpushedNewElementIds.has(localObj.id) &&
              !deletedVersionById[localObj.id]
            ) {
              reconciledObjects.push(localObj);
            }
          }

          // Drop stale pending markers for elements that were deleted remotely
          const removedIds = new Set<string>();
          for (const localObj of current.objects) {
            if (
              !remoteById.has(localObj.id) &&
              !unpushedNewElementIds.has(localObj.id)
            ) {
              removedIds.add(localObj.id);
              delete pendingVersionById[localObj.id];
            }
          }
          // Also drop deletedVersion markers for elements already deleted on server
          for (const delId of Object.keys(deletedVersionById)) {
            if (!remoteById.has(delId)) {
              delete deletedVersionById[delId];
            }
          }

          const normalized = normalizeLayerOrder(reconciledObjects);
          const nextPendingIds = Object.keys(pendingVersionById);
          const nextDeletedIds = Object.keys(deletedVersionById);
          const hasLocalChanges =
            nextPendingIds.length > 0 || nextDeletedIds.length > 0;

          const nextSelectedId =
            state.selectedObjectId &&
            normalized.some((o) => o.id === state.selectedObjectId)
              ? state.selectedObjectId
              : null;
          const nextEditingId =
            state.editingTextObjectId &&
            nextSelectedId === state.editingTextObjectId
              ? state.editingTextObjectId
              : null;

          const nextPast =
            removedIds.size > 0
              ? state.past.map((snap) => ({
                  ...snap,
                  objects: snap.objects.filter((o) => !removedIds.has(o.id)),
                }))
              : state.past;
          const nextFuture =
            removedIds.size > 0
              ? state.future.map((snap) => ({
                  ...snap,
                  objects: snap.objects.filter((o) => !removedIds.has(o.id)),
                }))
              : state.future;

          const nextPage: JournalPage = {
            ...current,
            title: remotePage.title,
            orderIndex: remotePage.orderIndex,
            background: remotePage.background,
            objects: normalized,
            updatedAt: Math.max(current.updatedAt, remotePage.updatedAt),
          };
          pageToPersist = nextPage;
          persistAsClean = !hasLocalChanges;

          return {
            activePage: nextPage,
            past: nextPast,
            future: nextFuture,
            selectedObjectId: nextSelectedId,
            editingTextObjectId: nextEditingId,
            textInteractionState: resolveTextInteractionState(
              nextSelectedId,
              nextSelectedId,
              nextEditingId
            ),
            pendingElementIds: nextPendingIds,
            deletedElementIds: nextDeletedIds,
            isDirty: hasLocalChanges,
            saveStatus: hasLocalChanges ? state.saveStatus : 'saved',
          };
        });

        if (pageToPersist) {
          await (persistAsClean
            ? savePage(pageToPersist)
            : savePageDraft(pageToPersist));
        }
      } catch {
        // Keep current local state when offline; next reconnect/open will reconcile
      }
    },

    selectObject: (objectId) => {
      if (!objectId) {
        set({
          selectedObjectId: null,
          editingTextObjectId: null,
          textInteractionState: 'unselected',
        });
        return;
      }
      const currentPage = get().activePage;
      const target = currentPage?.objects.find((o) => o.id === objectId);
      const isText = target?.objectType === 'text';
      const currentEditing = get().editingTextObjectId;
      // Preserve editing state only when re-selecting the exact text box being edited.
      if (isText && currentEditing === objectId) {
        set({
          selectedObjectId: objectId,
          editingTextObjectId: objectId,
          textInteractionState: 'editing',
        });
        return;
      }
      set({
        selectedObjectId: objectId,
        editingTextObjectId: null,
        textInteractionState: isText ? 'selected' : 'unselected',
      });
    },

    startEditingText: (objectId) => {
      const currentPage = get().activePage;
      const target = currentPage?.objects.find((o) => o.id === objectId);
      if (!target || target.objectType !== 'text' || target.locked) return;
      if (
        get().editingTextObjectId === objectId &&
        get().textInteractionState === 'editing'
      ) {
        return;
      }
      // Capture a single undo checkpoint before the editing session begins.
      const nextPast = currentPage
        ? [...get().past, currentPage].slice(-MAX_HISTORY)
        : get().past;
      set({
        selectedObjectId: objectId,
        editingTextObjectId: objectId,
        textInteractionState: 'editing',
        past: nextPast,
        future: [],
      });
    },

    finishEditingText: (options) => {
      const preserveSelection = options?.preserveSelection ?? true;
      const editingId = get().editingTextObjectId;
      if (!editingId && get().textInteractionState !== 'editing') return;

      const currentPage = get().activePage;
      const targetExists = Boolean(
        editingId && currentPage?.objects.some((o) => o.id === editingId)
      );

      if (preserveSelection && editingId && targetExists) {
        set({
          selectedObjectId: editingId,
          editingTextObjectId: null,
          textInteractionState: 'selected',
        });
      } else {
        set({
          selectedObjectId: preserveSelection ? get().selectedObjectId : null,
          editingTextObjectId: null,
          textInteractionState:
            preserveSelection &&
            currentPage?.objects.find((o) => o.id === get().selectedObjectId)
              ?.objectType === 'text'
              ? 'selected'
              : 'unselected',
        });
      }
    },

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
      unpushedNewElementIds.add(positioned.id);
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
      recordElementChanges([objectId], []);
      const updatedPage: JournalPage = {
        ...current,
        objects: current.objects.map((obj) => (obj.id === objectId ? updater(obj) : obj)),
        updatedAt: Date.now(),
      };
      set({
        activePage: updatedPage,
        isDirty: true,
        saveStatus: 'idle',
        pendingElementIds: Object.keys(pendingVersionById),
      });
      scheduleDraftSync(800);
    },

    replaceObjectsSilent: (objects) => {
      const current = get().activePage;
      if (!current) return;
      const normalized = normalizeLayerOrder(objects);
      const { modifiedIds, deletedIds } = diffObjects(current.objects, normalized);
      recordElementChanges(modifiedIds, deletedIds);
      const updatedPage: JournalPage = {
        ...current,
        objects: normalized,
        updatedAt: Date.now(),
      };
      set({
        activePage: updatedPage,
        isDirty: true,
        saveStatus: 'idle',
        pendingElementIds: Object.keys(pendingVersionById),
        deletedElementIds: Object.keys(deletedVersionById),
      });
      scheduleDraftSync(800);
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
      unpushedNewElementIds.add(copy.id);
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
      const wasSelected = get().selectedObjectId === objectId;
      const wasEditing = get().editingTextObjectId === objectId;
      const nextSelected = wasSelected ? null : get().selectedObjectId;
      const nextEditing = wasEditing ? null : get().editingTextObjectId;
      commitMutation(
        {
          ...current,
          objects: current.objects.filter((obj) => obj.id !== objectId),
        },
        nextSelected
      );
      if (wasSelected || wasEditing) {
        set({
          editingTextObjectId: nextEditing,
          textInteractionState: nextEditing ? 'editing' : 'unselected',
        });
      }
    },

    deleteElementAndSync: async (objectId: string) => {
      const current = get().activePage;
      if (!current) return { ok: true };
      const target = current.objects.find((obj) => obj.id === objectId);
      if (!target) return { ok: true };

      const isSyncedRemote =
        isSupabaseConfigured() &&
        isUuid(current.id) &&
        isUuid(current.journalId);

      if (!isSyncedRemote) {
        get().deleteObject(objectId);
        return { ok: true };
      }

      if (unpushedNewElementIds.has(objectId)) {
        // Element only existed locally and was never inserted in Supabase
        unpushedNewElementIds.delete(objectId);
        delete pendingVersionById[objectId];
        delete deletedVersionById[objectId];
        let pageToPersist: JournalPage | null = null;
        let persistAsClean = false;

        set((state) => {
          const cur = state.activePage;
          if (!cur) return {};
          const nextPendingIds = Object.keys(pendingVersionById);
          const nextDeletedIds = Object.keys(deletedVersionById);
          const hasLocalChanges =
            nextPendingIds.length > 0 || nextDeletedIds.length > 0;
          const clearedSel =
            state.selectedObjectId === objectId ||
            state.editingTextObjectId === objectId;
          const nextPage: JournalPage = {
            ...cur,
            objects: normalizeLayerOrder(
              cur.objects.filter((obj) => obj.id !== objectId)
            ),
            updatedAt: Date.now(),
          };
          pageToPersist = nextPage;
          persistAsClean = !hasLocalChanges;
          return {
            activePage: nextPage,
            pendingElementIds: nextPendingIds,
            deletedElementIds: nextDeletedIds,
            isDirty: hasLocalChanges,
            saveStatus: hasLocalChanges ? 'idle' : 'saved',
            ...(clearedSel
              ? {
                  selectedObjectId: null,
                  editingTextObjectId: null,
                  textInteractionState: 'unselected' as TextInteractionState,
                }
              : {}),
          };
        });
        if (pageToPersist) {
          await (persistAsClean
            ? savePage(pageToPersist)
            : savePageDraft(pageToPersist));
        }
        return { ok: true };
      }

      // Optimistically remove locally and immediately delete from Supabase
      get().deleteObject(objectId);
      const deleteSeq = deletedVersionById[objectId];
      clearDraftTimer();

      while (activeSyncPromise) {
        await activeSyncPromise.catch(() => undefined);
      }

      try {
        await deleteElementRemote(objectId, current.id);

        if (deletedVersionById[objectId] === deleteSeq) {
          delete deletedVersionById[objectId];
        }

        const latest = get();
        if (latest.activePage?.id === current.id) {
          const nextPendingIds = Object.keys(pendingVersionById);
          const nextDeletedIds = Object.keys(deletedVersionById);
          const hasLocalChanges =
            nextPendingIds.length > 0 || nextDeletedIds.length > 0;

          set({
            pendingElementIds: nextPendingIds,
            deletedElementIds: nextDeletedIds,
            isDirty: hasLocalChanges,
            saveStatus: hasLocalChanges ? 'idle' : 'saved',
          });

          const updatedPage = get().activePage;
          if (updatedPage) {
            await (hasLocalChanges
              ? savePageDraft(updatedPage)
              : savePage(updatedPage));
          }
        }
        return { ok: true };
      } catch (err) {
        // Database deletion failed: restore element cleanly and notify caller
        if (deletedVersionById[objectId] === deleteSeq) {
          delete deletedVersionById[objectId];
        }

        let pageToPersist: JournalPage | null = null;
        set((state) => {
          const cur = state.activePage;
          if (!cur || cur.id !== current.id) return {};
          const alreadyPresent = cur.objects.some((o) => o.id === objectId);
          const restoredObjects = alreadyPresent
            ? cur.objects
            : normalizeLayerOrder([...cur.objects, target]);
          const nextPendingIds = Object.keys(pendingVersionById);
          const nextDeletedIds = Object.keys(deletedVersionById);
          const nextPage: JournalPage = {
            ...cur,
            objects: restoredObjects,
          };
          pageToPersist = nextPage;
          return {
            activePage: nextPage,
            pendingElementIds: nextPendingIds,
            deletedElementIds: nextDeletedIds,
            isDirty: nextPendingIds.length > 0 || nextDeletedIds.length > 0,
            saveStatus: 'error',
          };
        });
        if (pageToPersist) {
          await savePageDraft(pageToPersist);
        }

        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Failed to delete element from server.',
        };
      }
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
      const target = current.objects.find((obj) => obj.id === objectId);
      const willLock = Boolean(target && !target.locked);
      const isEditingTarget = get().editingTextObjectId === objectId;
      commitMutation({
        ...current,
        objects: current.objects.map((obj) =>
          obj.id === objectId ? { ...obj, locked: !obj.locked } : obj
        ),
      });
      if (willLock && isEditingTarget) {
        set({
          editingTextObjectId: null,
          textInteractionState: 'selected',
        });
      }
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
      set({
        selectedObjectId: next.id,
        editingTextObjectId: null,
        textInteractionState: next.objectType === 'text' ? 'selected' : 'unselected',
      });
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
      set({
        editingTextObjectId: null,
        textInteractionState: 'unselected',
      });
    },

    undo: () => {
      const { past, activePage, future } = get();
      if (past.length === 0 || !activePage) return;
      const previous = past[past.length - 1];
      const { modifiedIds, deletedIds } = diffObjects(
        activePage.objects,
        previous.objects
      );
      recordElementChanges(modifiedIds, deletedIds);
      set({
        activePage: previous,
        past: past.slice(0, -1),
        future: [activePage, ...future].slice(0, MAX_HISTORY),
        selectedObjectId: null,
        editingTextObjectId: null,
        textInteractionState: 'unselected',
        isDirty: true,
        saveStatus: 'idle',
        pendingElementIds: Object.keys(pendingVersionById),
        deletedElementIds: Object.keys(deletedVersionById),
      });
      scheduleDraftSync(950);
    },

    redo: () => {
      const { past, activePage, future } = get();
      if (future.length === 0 || !activePage) return;
      const next = future[0];
      const { modifiedIds, deletedIds } = diffObjects(
        activePage.objects,
        next.objects
      );
      recordElementChanges(modifiedIds, deletedIds);
      set({
        activePage: next,
        past: [...past, activePage].slice(-MAX_HISTORY),
        future: future.slice(1),
        selectedObjectId: null,
        editingTextObjectId: null,
        textInteractionState: 'unselected',
        isDirty: true,
        saveStatus: 'idle',
        pendingElementIds: Object.keys(pendingVersionById),
        deletedElementIds: Object.keys(deletedVersionById),
      });
      scheduleDraftSync(950);
    },

    commitSave: async () => {
      clearDraftTimer();
      const page = get().activePage;
      if (!page) return null;
      set({ saveStatus: 'saving' });
      try {
        await savePage(page);
        if (isSupabaseConfigured()) {
          await runSerializedSync({
            kind: 'commit',
            expectedPageId: page.id,
            recordHistorySnapshots: true,
          });
        } else {
          resetTrackedElements();
          set({
            isDirty: false,
            saveStatus: 'saved',
            hasRecoveredDraft: false,
            pendingElementIds: [],
            deletedElementIds: [],
          });
        }
        return get().activePage;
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

    syncObjectImmediately: async (objectId: string) => {
      const page = get().activePage;
      if (!page || !isSupabaseConfigured() || !isUuid(page.id) || !isUuid(page.journalId)) {
        return false;
      }
      const target = page.objects.find((obj) => obj.id === objectId);
      if (!target) return false;
      const versionAtStart = pendingVersionById[objectId];
      try {
        const uid = useLibraryStore.getState().userProfile.id;
        await upsertSingleElementRemote(page.id, target, isUuid(uid) ? uid : null);
        unpushedNewElementIds.delete(objectId);
        if (versionAtStart !== undefined && pendingVersionById[objectId] === versionAtStart) {
          delete pendingVersionById[objectId];
        }
        const nextPendingIds = Object.keys(pendingVersionById);
        const nextDeletedIds = Object.keys(deletedVersionById);
        if (get().activePage?.id === page.id) {
          set({
            pendingElementIds: nextPendingIds,
            deletedElementIds: nextDeletedIds,
            isDirty: nextPendingIds.length > 0 || nextDeletedIds.length > 0,
          });
        }
        return true;
      } catch {
        return false;
      }
    },

    discardPendingElementSync: (elementId: string) => {
      const { activePage } = get();
      if (activePage) {
        void savePageDraft(activePage);
      }
      delete pendingVersionById[elementId];
      delete deletedVersionById[elementId];
      const nextPendingIds = Object.keys(pendingVersionById);
      const nextDeletedIds = Object.keys(deletedVersionById);
      set({
        pendingElementIds: nextPendingIds,
        deletedElementIds: nextDeletedIds,
        isDirty: nextPendingIds.length > 0 || nextDeletedIds.length > 0,
      });
    },

    closeEditor: async () => {
      const closingSeq = ++openRequestSeq;
      clearDraftTimer();
      const { activePage, isDirty } = get();
      if (activePage && isDirty) {
        await savePage(activePage);
        if (isSupabaseConfigured()) {
          await runSerializedSync({
            kind: 'commit',
            expectedPageId: activePage.id,
            recordHistorySnapshots: true,
          }).catch(() => {
            // Preserve local SQLite save on offline exit
          });
        }
      } else if (activeSyncPromise) {
        await activeSyncPromise.catch(() => undefined);
      }
      if (openRequestSeq !== closingSeq) return;
      resetTrackedElements();
      set({
        activePage: null,
        selectedObjectId: null,
        past: [],
        future: [],
        isDirty: false,
        saveStatus: 'idle',
        hasRecoveredDraft: false,
        activeToolSheet: 'none',
        pendingElementIds: [],
        deletedElementIds: [],
      });
    },
  };
});
