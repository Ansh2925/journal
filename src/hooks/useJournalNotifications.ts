import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { AppNotification } from '@/document/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  deleteNotification,
  fetchNotifications,
  markNotificationsRead,
} from '@/services/notificationService';
import { subscribeCollaborationRealtime } from '@/services/realtimeService';
import { isUuid } from '@/services/retry';

export function useJournalNotifications(userId: string | undefined) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const canSync = Boolean(userId && isSupabaseConfigured() && isUuid(userId));

  const refresh = useCallback(async () => {
    if (!canSync) {
      setNotifications([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const items = await fetchNotifications(60);
      if (mountedRef.current) {
        // Deduplicate defensively by id
        const seen = new Set<string>();
        const unique = items.filter((item) => {
          if (seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        setNotifications(unique);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to load notifications');
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [canSync]);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    if (!canSync) {
      return () => {
        active = false;
        mountedRef.current = false;
      };
    }
    fetchNotifications(60)
      .then((items) => {
        if (!active || !mountedRef.current) return;
        const seen = new Set<string>();
        const unique = items.filter((item) => {
          if (seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        setNotifications(unique);
      })
      .catch((err) => {
        if (!active || !mountedRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load notifications');
      });
    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [canSync]);

  useEffect(() => {
    if (!canSync || !userId) return;
    const unsubscribe = subscribeCollaborationRealtime({
      userId,
      onNotificationChange: () => {
        void refresh();
      },
    });
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });
    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [canSync, refresh, userId]);

  const markRead = useCallback(async (ids?: string[]) => {
    if (!canSync) return;
    const now = Date.now();
    setNotifications((prev) =>
      prev.map((n) =>
        !ids || ids.includes(n.id) ? { ...n, readAt: n.readAt ?? now } : n
      )
    );
    try {
      await markNotificationsRead(ids);
    } catch {
      void refresh();
    }
  }, [canSync, refresh]);

  const remove = useCallback(async (id: string) => {
    if (!canSync) return;
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await deleteNotification(id);
    } catch {
      void refresh();
    }
  }, [canSync, refresh]);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return {
    notifications,
    unreadCount,
    isLoading,
    error,
    refresh,
    markRead,
    remove,
  };
}
