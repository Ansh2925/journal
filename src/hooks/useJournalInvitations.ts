import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { JournalInvitation } from '@/document/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  cancelJournalInvitation,
  fetchMyInvitations,
  respondToJournalInvitation,
} from '@/services/journalInvitationService';
import { subscribeCollaborationRealtime } from '@/services/realtimeService';
import { isUuid } from '@/services/retry';

export function useJournalInvitations(
  userId: string | undefined,
  options?: { journalId?: string; onAccepted?: () => void }
) {
  const [invitations, setInvitations] = useState<JournalInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const busyRef = useRef<Set<string>>(new Set());

  const canSync = Boolean(userId && isSupabaseConfigured() && isUuid(userId));
  const journalId = options?.journalId;
  const onAccepted = options?.onAccepted;

  const refresh = useCallback(async () => {
    if (!canSync) {
      setInvitations([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const all = await fetchMyInvitations();
      if (mountedRef.current) {
        const filtered = journalId
          ? all.filter((i) => i.journalId === journalId)
          : all;
        setInvitations(filtered);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to load invitations');
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [canSync, journalId]);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    if (!canSync) {
      return () => {
        active = false;
        mountedRef.current = false;
      };
    }
    fetchMyInvitations()
      .then((all) => {
        if (!active || !mountedRef.current) return;
        const filtered = journalId
          ? all.filter((i) => i.journalId === journalId)
          : all;
        setInvitations(filtered);
      })
      .catch((err) => {
        if (!active || !mountedRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load invitations');
      });
    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [canSync, journalId]);

  useEffect(() => {
    if (!canSync || !userId) return;
    const unsubscribe = subscribeCollaborationRealtime({
      userId,
      journalId,
      onInvitationChange: () => {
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
  }, [canSync, journalId, refresh, userId]);

  const respond = useCallback(
    async (
      invitationId: string,
      decision: 'accept' | 'decline',
      approvedRole?: 'editor' | 'viewer'
    ) => {
      if (busyRef.current.has(invitationId)) return false;
      busyRef.current.add(invitationId);
      setBusyId(invitationId);
      setError(null);
      try {
        await respondToJournalInvitation({
          invitationId,
          decision,
          approvedRole,
        });
        await refresh();
        if (decision === 'accept') {
          onAccepted?.();
        }
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Could not update invitation');
        }
        return false;
      } finally {
        busyRef.current.delete(invitationId);
        if (mountedRef.current) setBusyId(null);
      }
    },
    [onAccepted, refresh]
  );

  const cancel = useCallback(
    async (invitationId: string) => {
      if (busyRef.current.has(invitationId)) return false;
      busyRef.current.add(invitationId);
      setBusyId(invitationId);
      setError(null);
      try {
        await cancelJournalInvitation(invitationId);
        await refresh();
        return true;
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Could not cancel invitation');
        }
        return false;
      } finally {
        busyRef.current.delete(invitationId);
        if (mountedRef.current) setBusyId(null);
      }
    },
    [refresh]
  );

  const pendingIncomingInvitations = useMemo(
    () =>
      invitations.filter(
        (i) =>
          i.status === 'pending' &&
          i.kind === 'invitation' &&
          i.recipientId === userId
      ),
    [invitations, userId]
  );

  const pendingIncomingRequests = useMemo(
    () =>
      invitations.filter(
        (i) =>
          i.status === 'pending' &&
          i.kind === 'join_request' &&
          i.recipientId === userId
      ),
    [invitations, userId]
  );

  const pendingOutgoing = useMemo(
    () =>
      invitations.filter(
        (i) => i.status === 'pending' && i.senderId === userId
      ),
    [invitations, userId]
  );

  const pendingInboxCount =
    pendingIncomingInvitations.length + pendingIncomingRequests.length;

  return {
    invitations,
    pendingIncomingInvitations,
    pendingIncomingRequests,
    pendingOutgoing,
    pendingInboxCount,
    isLoading,
    busyId,
    error,
    refresh,
    respond,
    cancel,
  };
}
