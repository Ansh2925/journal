import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchJournalMembers,
  JournalMemberDetail,
  removeJournalMember,
  updateJournalMemberPermissions,
} from '@/services/journalMembershipService';
import { subscribeCollaborationRealtime } from '@/services/realtimeService';
import { isUuid } from '@/services/retry';
import { useLibraryStore } from '@/store/useLibraryStore';

export function useJournalMembership(
  journalId: string | undefined,
  userId: string | undefined,
  ownerId?: string
) {
  const [members, setMembers] = useState<JournalMemberDetail[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const refreshJournal = useLibraryStore((s) => s.refreshJournal);

  const canSync = Boolean(
    journalId && userId && isSupabaseConfigured() && isUuid(journalId) && isUuid(userId)
  );

  const refresh = useCallback(async () => {
    if (!canSync || !journalId) {
      setMembers([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchJournalMembers(journalId, ownerId);
      if (mountedRef.current) {
        setMembers(list);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to load members');
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [canSync, journalId, ownerId]);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    if (!canSync || !journalId) {
      return () => {
        active = false;
        mountedRef.current = false;
      };
    }
    fetchJournalMembers(journalId, ownerId)
      .then((list) => {
        if (!active || !mountedRef.current) return;
        setMembers(list);
      })
      .catch((err) => {
        if (!active || !mountedRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load members');
      });
    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [canSync, journalId, ownerId]);

  useEffect(() => {
    if (!canSync || !userId || !journalId) return;
    return subscribeCollaborationRealtime({
      userId,
      journalId,
      onMembershipChange: () => {
        void refresh();
        void refreshJournal(journalId);
      },
    });
  }, [canSync, journalId, refresh, refreshJournal, userId]);

  const updateMember = useCallback(
    async (params: {
      memberUserId: string;
      role: 'editor' | 'viewer';
      canEditOthers?: boolean;
      canDeleteOthers?: boolean;
    }) => {
      if (!journalId) return false;
      setBusyMemberId(params.memberUserId);
      setError(null);
      try {
        await updateJournalMemberPermissions({
          journalId,
          memberUserId: params.memberUserId,
          role: params.role,
          canEditOthers: params.canEditOthers,
          canDeleteOthers: params.canDeleteOthers,
        });
        await Promise.all([refresh(), refreshJournal(journalId)]);
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Unable to update member');
        }
        return false;
      } finally {
        if (mountedRef.current) setBusyMemberId(null);
      }
    },
    [journalId, refresh, refreshJournal]
  );

  const removeMember = useCallback(
    async (memberUserId: string) => {
      if (!journalId) return false;
      setBusyMemberId(memberUserId);
      setError(null);
      try {
        await removeJournalMember(journalId, memberUserId);
        await Promise.all([refresh(), refreshJournal(journalId)]);
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Unable to remove member');
        }
        return false;
      } finally {
        if (mountedRef.current) setBusyMemberId(null);
      }
    },
    [journalId, refresh, refreshJournal]
  );

  return {
    members,
    isLoading,
    busyMemberId,
    error,
    refresh,
    updateMember,
    removeMember,
  };
}
