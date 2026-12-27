import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import {
  DrawingCollabEvent,
  emitDrawingCollabEvent,
  subscribeDrawingCollabEvents,
} from '@/drawing/collaboration';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  PageRealtimeHandle,
  subscribePageRealtime,
} from '@/services/realtimeService';
import { useEditorStore } from '@/store/useEditorStore';

/**
 * Syncs the active editor page with Supabase Realtime (both Postgres row updates
 * for persisted elements/pages and low-latency broadcast for progressive drawing strokes).
 */
export function useJournalEditorSync(
  pageId: string | undefined,
  currentUserId: string
) {
  const realtimeRef = useRef<PageRealtimeHandle | null>(null);

  useEffect(() => {
    if (!pageId || !isSupabaseConfigured()) return;

    const handle = subscribePageRealtime(pageId, {
      onElementUpsert: (incomingObj) => {
        const store = useEditorStore.getState();
        if (store.activePage?.id !== pageId) return;
        store.applyRemoteElementUpsert(incomingObj);
      },
      onElementDelete: (deletedId) => {
        const store = useEditorStore.getState();
        if (store.activePage?.id !== pageId) return;
        void store.applyRemoteElementDelete(deletedId);
      },
      onPageUpdated: (pageRow) => {
        const store = useEditorStore.getState();
        const active = store.activePage;
        if (!active || active.id !== pageId) return;
        store.applyRemotePagePatch({
          title: pageRow.title,
          orderIndex: pageRow.page_order,
        });
      },
      onDrawingBroadcast: (event: DrawingCollabEvent) => {
        if (event.userId !== currentUserId) {
          emitDrawingCollabEvent(event);
        }
      },
      onReconnect: () => {
        void useEditorStore.getState().reconcilePageWithRemote(pageId);
      },
      onSubscriptionError: (_status, err) => {
        if (err) {
          console.warn('[useJournalEditorSync] Realtime channel error:', err.message);
        }
      },
    });

    realtimeRef.current = handle;

    // Forward local progressive drawing events to Supabase Realtime Broadcast
    const unsubLocalCollab = subscribeDrawingCollabEvents((event) => {
      if (event.pageId === pageId && event.userId === currentUserId) {
        handle.broadcastDrawingEvent(event);
      }
    });

    // Reconcile local page state with PostgreSQL when returning to foreground
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void useEditorStore.getState().reconcilePageWithRemote(pageId);
      }
    });

    return () => {
      appStateSub.remove();
      unsubLocalCollab();
      handle.unsubscribe();
      realtimeRef.current = null;
    };
  }, [currentUserId, pageId]);
}
