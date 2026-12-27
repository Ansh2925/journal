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
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'journal_settings' },
      () => params.onSyncNeeded()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

/**
 * Subscribes to collaboration events (invitations, join requests, notifications,
 * membership changes, and sharing settings) with automatic cleanup.
 */
export function subscribeCollaborationRealtime(params: {
  userId: string;
  journalId?: string;
  onInvitationChange?: () => void;
  onNotificationInsert?: (notificationId: string) => void;
  onNotificationChange?: () => void;
  onMembershipChange?: () => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client || !isUuid(params.userId)) return () => {};

  const channelName = `collab:${params.userId}:${params.journalId ?? 'all'}:${++subscriptionSeq}`;
  const channel = client.channel(channelName);

  if (params.onInvitationChange) {
    const filter = params.journalId
      ? `journal_id=eq.${params.journalId}`
      : undefined;
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'journal_invitations',
        ...(filter ? { filter } : {}),
      },
      () => params.onInvitationChange?.()
    );
  }

  if (params.onNotificationInsert || params.onNotificationChange) {
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${params.userId}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          const id = (payload.new as { id?: string } | null)?.id;
          if (id) params.onNotificationInsert?.(id);
        }
        params.onNotificationChange?.();
      }
    );
  }

  if (params.onMembershipChange) {
    const filter = params.journalId
      ? `journal_id=eq.${params.journalId}`
      : undefined;
    channel
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'journal_members',
          ...(filter ? { filter } : {}),
        },
        () => params.onMembershipChange?.()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'journal_settings',
          ...(filter ? { filter } : {}),
        },
        () => params.onMembershipChange?.()
      );
  }

  channel.subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export interface PageRealtimeCallbacks {
  onPageUpdated?: (pageRow: PageDbRow) => void;
  onElementUpsert?: (element: PageObject) => void;
  onElementDelete?: (elementId: string) => void;
  onDrawingBroadcast?: (event: DrawingCollabEvent) => void;
  onReconnect?: () => void;
  onSubscriptionError?: (status: string, error?: Error) => void;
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

  let hasSubscribedOnce = false;
  let unsubscribed = false;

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
          if (oldRow?.page_id && oldRow.page_id !== pageId) {
            return;
          }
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
    .subscribe((status, err) => {
      if (unsubscribed) return;
      if (status === 'SUBSCRIBED') {
        if (hasSubscribedOnce) {
          callbacks.onReconnect?.();
        }
        hasSubscribedOnce = true;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        callbacks.onSubscriptionError?.(status, err);
      }
    });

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
      unsubscribed = true;
      void client.removeChannel(dbChannel);
      void client.removeChannel(broadcastChannel);
    },
  };
}
