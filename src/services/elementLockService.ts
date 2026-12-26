import { getSupabaseClient, requireSupabase } from '@/lib/supabase';
import { ElementLockRow } from '@/types/database';
import { isUuid } from './retry';

export const ELEMENT_LOCK_DURATION_MS = 30_000;
export const ELEMENT_LOCK_HEARTBEAT_MS = 10_000;

export interface ElementLockInfo {
  id?: string;
  journalId: string;
  elementId: string;
  userId: string;
  username: string;
  avatarUrl?: string;
  lockedAt: number;
  expiresAt: number;
  updatedAt?: number;
}

export type ElementLocksMap = Record<string, ElementLockInfo>;

export interface AcquireElementLockResult {
  success: boolean;
  lock: ElementLockInfo | null;
  reason:
    | 'acquired'
    | 'renewed'
    | 'locked_by_other'
    | 'not_authorized'
    | 'element_not_found'
    | 'error';
}

export interface RenewElementLockResult {
  success: boolean;
  expiresAt: number | null;
  lockedByOther: ElementLockInfo | null;
}

export interface LockProfileFallback {
  name: string;
  avatarUrl?: string;
}

let lockSubscriptionSeq = 0;

export async function fetchJournalElementLocksRemote(
  journalId: string
): Promise<ElementLockInfo[]> {
  if (!isUuid(journalId)) return [];
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_journal_element_locks', {
    p_journal_id: journalId,
  });
  if (error) {
    throw new Error(error.message);
  }
  const now = Date.now();
  return (data ?? [])
    .map((row) => ({
      id: row.id,
      journalId: row.journal_id,
      elementId: row.element_id,
      userId: row.user_id,
      username: row.username || 'Collaborator',
      avatarUrl: row.avatar_url ?? undefined,
      lockedAt: Date.parse(row.locked_at) || now,
      expiresAt: Date.parse(row.expires_at) || now + ELEMENT_LOCK_DURATION_MS,
      updatedAt: Date.parse(row.updated_at) || now,
    }))
    .filter((item) => item.expiresAt > now);
}

export async function acquireElementLockRemote(
  journalId: string,
  elementId: string
): Promise<AcquireElementLockResult> {
  if (!isUuid(journalId) || !isUuid(elementId)) {
    return { success: false, lock: null, reason: 'error' };
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('acquire_element_lock', {
    p_journal_id: journalId,
    p_element_id: elementId,
  });
  if (error) {
    throw new Error(error.message);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { success: false, lock: null, reason: 'error' };
  }
  const now = Date.now();
  const lock: ElementLockInfo | null = row.locked_by
    ? {
        id: row.lock_id ?? undefined,
        journalId: row.journal_id,
        elementId: row.element_id,
        userId: row.locked_by,
        username: row.username || 'Collaborator',
        avatarUrl: row.avatar_url ?? undefined,
        lockedAt: row.locked_at ? Date.parse(row.locked_at) || now : now,
        expiresAt: row.expires_at
          ? Date.parse(row.expires_at) || now + ELEMENT_LOCK_DURATION_MS
          : now + ELEMENT_LOCK_DURATION_MS,
        updatedAt: now,
      }
    : null;

  const reason = (
    ['acquired', 'renewed', 'locked_by_other', 'not_authorized', 'element_not_found'].includes(
      row.reason
    )
      ? row.reason
      : 'error'
  ) as AcquireElementLockResult['reason'];

  return {
    success: Boolean(row.success),
    lock,
    reason,
  };
}

export async function renewElementLockRemote(
  journalId: string,
  elementId: string
): Promise<RenewElementLockResult> {
  if (!isUuid(journalId) || !isUuid(elementId)) {
    return { success: false, expiresAt: null, lockedByOther: null };
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('renew_element_lock', {
    p_journal_id: journalId,
    p_element_id: elementId,
  });
  if (error) {
    throw new Error(error.message);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { success: false, expiresAt: null, lockedByOther: null };
  }
  const now = Date.now();
  if (row.success) {
    return {
      success: true,
      expiresAt: row.expires_at
        ? Date.parse(row.expires_at) || now + ELEMENT_LOCK_DURATION_MS
        : now + ELEMENT_LOCK_DURATION_MS,
      lockedByOther: null,
    };
  }
  const lockedByOther: ElementLockInfo | null = row.locked_by
    ? {
        journalId,
        elementId,
        userId: row.locked_by,
        username: row.username || 'Collaborator',
        avatarUrl: row.avatar_url ?? undefined,
        lockedAt: now,
        expiresAt: row.expires_at
          ? Date.parse(row.expires_at) || now + ELEMENT_LOCK_DURATION_MS
          : now + ELEMENT_LOCK_DURATION_MS,
      }
    : null;
  return {
    success: false,
    expiresAt: null,
    lockedByOther,
  };
}

export async function releaseElementLockRemote(
  journalId: string,
  elementId: string
): Promise<boolean> {
  if (!isUuid(journalId) || !isUuid(elementId)) return false;
  const client = getSupabaseClient();
  if (!client) return false;
  const { data, error } = await client.rpc('release_element_lock', {
    p_journal_id: journalId,
    p_element_id: elementId,
  });
  if (error) return false;
  return Boolean(data);
}

export async function releaseMyJournalElementLocksRemote(
  journalId: string
): Promise<number> {
  if (!isUuid(journalId)) return 0;
  const client = getSupabaseClient();
  if (!client) return 0;
  const { data, error } = await client.rpc('release_my_journal_element_locks', {
    p_journal_id: journalId,
  });
  if (error) return 0;
  return typeof data === 'number' ? data : 0;
}

export async function fetchLockOwnerProfileRemote(
  userId: string
): Promise<LockProfileFallback | null> {
  if (!isUuid(userId)) return null;
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('profiles')
    .select('full_name, email, avatar_url')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return null;
  const name =
    data.full_name?.trim() ||
    data.email?.split('@')[0] ||
    'Collaborator';
  return {
    name,
    avatarUrl: data.avatar_url ?? undefined,
  };
}

export interface ElementLocksRealtimeCallbacks {
  onLockUpsert: (row: ElementLockRow) => void;
  onLockDelete: (oldRow: Partial<ElementLockRow>) => void;
}

/**
 * Single Supabase Realtime subscription for `public.element_locks` scoped to a journal.
 */
export function subscribeJournalElementLocks(
  journalId: string,
  callbacks: ElementLocksRealtimeCallbacks
): () => void {
  const client = getSupabaseClient();
  if (!client || !isUuid(journalId)) return () => {};

  const channelName = `element-locks:${journalId}:${++lockSubscriptionSeq}`;
  const channel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'element_locks',
        filter: `journal_id=eq.${journalId}`,
      },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldRow = (payload.old ?? {}) as Partial<ElementLockRow>;
          callbacks.onLockDelete(oldRow);
          return;
        }
        if (payload.new) {
          callbacks.onLockUpsert(payload.new as ElementLockRow);
        }
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
