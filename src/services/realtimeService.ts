import { getSupabaseClient } from '@/lib/supabase';
import { DrawingCollabEvent } from '@/drawing/collaboration';
import { ElementDbRow, PageDbRow } from '@/types/database';
import { dbRowToPageObject } from './mappers';
import { isUuid } from './retry';
import { PageObject } from '@/document/types';

let subscriptionSeq = 0;

/**
 * Subscribes to library-wide journal & membership changes for real-time dashboard updates.
 */
export function subscribeJournalLibraryRealtime(params: {
  userId: string;
  onSyncNeeded: () => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client || !isUuid(params.userId)) return () => {};

  const channelName = `library:${params.userId}:${++subscriptionSeq}`;
  const channel = client
    .channel(channelName)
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
  if (!client || !isUuid(pageId)) {
    return {
      broadcastDrawingEvent: () => {},
      unsubscribe: () => {},
    };
  }

  // Unique channel topic avoids "cannot add postgres_changes callbacks after subscribe()"
  // if React remounts before removeChannel finishes teardown.
  const dbChannel = client
    .channel(`page-db:${pageId}:${++subscriptionSeq}`)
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
    .subscribe();

  // Shared broadcast room so collaborators on the same page receive live strokes.
  const broadcastChannel = client
    .channel(`page:${pageId}`, {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'drawing_collab' }, (message) => {
      const ev = message.payload as DrawingCollabEvent | undefined;
      if (ev && callbacks.onDrawingBroadcast) {
        callbacks.onDrawingBroadcast(ev);
      }
    });

  if (
    broadcastChannel.state !== 'joined' &&
    broadcastChannel.state !== 'joining'
  ) {
    broadcastChannel.subscribe();
  }

  return {
    broadcastDrawingEvent: (event: DrawingCollabEvent) => {
      void broadcastChannel.send({
        type: 'broadcast',
        event: 'drawing_collab',
        payload: event,
      });
    },
    unsubscribe: () => {
      void client.removeChannel(dbChannel);
      void client.removeChannel(broadcastChannel);
    },
  };
}
