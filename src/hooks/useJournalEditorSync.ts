import { useEffect, useRef } from 'react';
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
        const active = store.activePage;
        if (!active || active.id !== pageId) return;
        const exists = active.objects.some((o) => o.id === incomingObj.id);
        const nextObjects = exists
          ? active.objects.map((o) => (o.id === incomingObj.id ? incomingObj : o))
          : [...active.objects, incomingObj];
        store.applyRemotePagePatch({ objects: nextObjects });
      },
      onElementDelete: (deletedId) => {
        const store = useEditorStore.getState();
        const active = store.activePage;
        if (!active || active.id !== pageId) return;
        store.applyRemotePagePatch({
          objects: active.objects.filter((o) => o.id !== deletedId),
        });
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
    });

    realtimeRef.current = handle;

    // Forward local progressive drawing events to Supabase Realtime Broadcast
    const unsubLocalCollab = subscribeDrawingCollabEvents((event) => {
      if (event.pageId === pageId && event.userId === currentUserId) {
        handle.broadcastDrawingEvent(event);
      }
    });

    return () => {
      unsubLocalCollab();
      handle.unsubscribe();
      realtimeRef.current = null;
    };
  }, [currentUserId, pageId]);
}
