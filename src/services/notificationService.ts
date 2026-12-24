import { requireSupabase } from '@/lib/supabase';
import { AppNotification } from '@/document/types';
import { NotificationRow } from '@/types/database';
import { isUuid } from './retry';

function mapNotificationRow(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    actorId: row.actor_id ?? undefined,
    journalId: row.journal_id ?? undefined,
    invitationId: row.invitation_id ?? undefined,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: (row.metadata as Record<string, unknown> | null) ?? undefined,
    readAt: row.read_at ? Date.parse(row.read_at) : undefined,
    createdAt: Date.parse(row.created_at) || Date.now(),
  };
}

export async function fetchNotifications(limit = 50): Promise<AppNotification[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapNotificationRow);
}

export async function markNotificationsRead(
  notificationIds?: string[]
): Promise<number> {
  const client = requireSupabase();
  const validIds = notificationIds?.filter(isUuid);
  const { data, error } = await client.rpc('mark_notifications_read', {
    notification_ids: validIds && validIds.length > 0 ? validIds : null,
  });
  if (error) throw new Error(error.message);
  return typeof data === 'number' ? data : 0;
}

export async function deleteNotification(notificationId: string): Promise<void> {
  if (!isUuid(notificationId)) return;
  const client = requireSupabase();
  const { error } = await client
    .from('notifications')
    .delete()
    .eq('id', notificationId);
  if (error) throw new Error(error.message);
}
