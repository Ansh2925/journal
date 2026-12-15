import { getSupabaseClient } from '@/lib/supabase';
import { DrawingCollabEvent } from '@/drawing/collaboration';
import { ElementDbRow, PageDbRow } from '@/types/database';
import { dbRowToPageObject } from './mappers';
import { PageObject } from '@/document/types';

/**
 * Subscribes to library-wide journal & membership changes for real-time dashboard updates.
 */
export function subscribeJournalLibraryRealtime(params: {
  userId: string;
  onSyncNeeded: () => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const channel = client
    .channel(`library:${params.userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'journals' },
      () => params.onSyncNeeded()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'journal_members' },
      () => params.onSyncNeeded()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export interface PageRealtimeCallbacks {
  onPageUpdated?: (pageRow: PageDbRow) => void;
  onElementUpsert?: (element: PageObject) => void;
  onElementDelete?: (elementId: string) => void;
  onDrawingBroadcast?: (event: DrawingCollabEvent) => void;
}

export interface PageRealtimeHandle {
  broadcastDrawingEvent: (event: DrawingCollabEvent) => void;
  unsubscribe: () => void;
}

/**
 * Connects Postgres Changes (`pages`, `elements`) and low-latency Realtime Broadcast
 * (progressive freehand strokes) for collaborative editing on an active page.
 */
export function subscribePageRealtime(
  pageId: string,
  callbacks: PageRealtimeCallbacks
): PageRealtimeHandle {
  const client = getSupabaseClient();
  if (!client) {
    return {
      broadcastDrawingEvent: () => {},
      unsubscribe: () => {},
    };
  }

  const channel = client
    .channel(`page:${pageId}`, {
      config: { broadcast: { self: false } },
    })
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'pages',
        filter: `id=eq.${pageId}`,
      },
      (payload) => {
        if (payload.new && callbacks.onPageUpdated) {
          callbacks.onPageUpdated(payload.new as PageDbRow);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'elements',
        filter: `page_id=eq.${pageId}`,
      },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldRow = payload.old as Partial<ElementDbRow> | null;
          if (oldRow?.id && callbacks.onElementDelete) {
            callbacks.onElementDelete(oldRow.id);
          }
          return;
        }
        if (payload.new && callbacks.onElementUpsert) {
          callbacks.onElementUpsert(
            dbRowToPageObject(payload.new as ElementDbRow)
          );
        }
      }
    )
    .on('broadcast', { event: 'drawing_collab' }, (message) => {
      const ev = message.payload as DrawingCollabEvent | undefined;
      if (ev && callbacks.onDrawingBroadcast) {
        callbacks.onDrawingBroadcast(ev);
      }
    })
    .subscribe();

  return {
    broadcastDrawingEvent: (event: DrawingCollabEvent) => {
      void channel.send({
        type: 'broadcast',
        event: 'drawing_collab',
        payload: event,
      });
    },
    unsubscribe: () => {
      void client.removeChannel(channel);
    },
  };
}
