import { useCallback, useState } from 'react';
import { JournalSharingPermissions } from '@/document/types';
import {
  disableJournalSharing,
  enableJournalSharing,
  regenerateShareCode,
  updateCollaborationSettings,
} from '@/services/journalSharingService';
import { sendJournalInvitation } from '@/services/journalInvitationService';
import { useLibraryStore } from '@/store/useLibraryStore';

export function useJournalSharing(journalId: string | undefined) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refreshJournal = useLibraryStore((s) => s.refreshJournal);

  const enable = useCallback(
    async (allowCollaboration = true) => {
      if (!journalId) return null;
      setIsBusy(true);
      setError(null);
      try {
        const res = await enableJournalSharing(journalId, allowCollaboration);
        await refreshJournal(journalId);
        return res;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to enable sharing');
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [journalId, refreshJournal]
  );

  const disable = useCallback(
    async (revokeMembers = false) => {
      if (!journalId) return null;
      setIsBusy(true);
      setError(null);
      try {
        const res = await disableJournalSharing(journalId, revokeMembers);
        await refreshJournal(journalId);
        return res;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to disable sharing');
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [journalId, refreshJournal]
  );

  const regenerate = useCallback(async () => {
    if (!journalId) return null;
    setIsBusy(true);
    setError(null);
    try {
      const code = await regenerateShareCode(journalId);
      await refreshJournal(journalId);
      return code;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to regenerate code');
      return null;
    } finally {
      setIsBusy(false);
    }
  }, [journalId, refreshJournal]);

  const updateSettings = useCallback(
    async (settings: JournalSharingPermissions) => {
      if (!journalId) return null;
      setIsBusy(true);
      setError(null);
      try {
        const updated = await updateCollaborationSettings(journalId, settings);
        await refreshJournal(journalId);
        return updated;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to update settings');
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [journalId, refreshJournal]
  );

  const invite = useCallback(
    async (params: {
      recipientEmail: string;
      role: 'editor' | 'viewer';
      message?: string;
    }) => {
      if (!journalId) return false;
      setIsBusy(true);
      setError(null);
      try {
        await sendJournalInvitation({
          journalId,
          recipientEmail: params.recipientEmail,
          role: params.role,
          message: params.message,
        });
        await refreshJournal(journalId);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to send invitation');
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [journalId, refreshJournal]
  );

  return {
    isBusy,
    error,
    clearError: () => setError(null),
    enable,
    disable,
    regenerate,
    updateSettings,
    invite,
  };
}
