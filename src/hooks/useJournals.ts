import { useCallback, useEffect } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { subscribeJournalLibraryRealtime } from '@/services/realtimeService';
import { useAuthStore } from '@/store/useAuthStore';
import { useLibraryStore } from '@/store/useLibraryStore';

/**
 * Provides journal library access with automatic Realtime Postgres subscription
 * whenever Supabase is active.
 */
export function useJournals() {
  const user = useAuthStore((s) => s.user);
  const journals = useLibraryStore((s) => s.journals);
  const isLoading = useLibraryStore((s) => s.isLoading);
  const initialized = useLibraryStore((s) => s.initialized);
  const error = useLibraryStore((s) => s.error);
  const loadLibrary = useLibraryStore((s) => s.loadLibrary);
  const createNewJournal = useLibraryStore((s) => s.createNewJournal);
  const updateJournalSettings = useLibraryStore((s) => s.updateJournalSettings);
  const removeJournal = useLibraryStore((s) => s.removeJournal);

  const refresh = useCallback(async () => {
    await loadLibrary();
  }, [loadLibrary]);

  const userId = user?.id;

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    const unsubscribe = subscribeJournalLibraryRealtime({
      userId,
      onSyncNeeded: () => {
        void loadLibrary();
      },
    });
    return unsubscribe;
  }, [loadLibrary, userId]);

  return {
    journals,
    isLoading,
    initialized,
    error,
    refresh,
    createNewJournal,
    updateJournalSettings,
    removeJournal,
  };
}
