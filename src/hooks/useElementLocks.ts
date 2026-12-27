import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Journal } from '@/document/types';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  acquireElementLockRemote,
  ELEMENT_LOCK_DURATION_MS,
  ELEMENT_LOCK_HEARTBEAT_MS,
  ElementLockInfo,
  ElementLocksMap,
  fetchJournalElementLocksRemote,
  fetchLockOwnerProfileRemote,
  LockProfileFallback,
  releaseElementLockRemote,
  releaseMyJournalElementLocksRemote,
  renewElementLockRemote,
  subscribeJournalElementLocks,
} from '@/services/elementLockService';
import { isUuid } from '@/services/retry';

export interface LockWarningBanner {
  elementId: string;
  title: string;
  message: string;
  username: string;
  avatarUrl?: string;
  timestamp: number;
}

export interface AcquireLockOutcome {
  acquired: boolean;
  lockedByOther?: ElementLockInfo | null;
  reason?: string;
}

interface UseElementLocksParams {
  journalId: string | undefined;
  pageId: string | undefined;
  journal: Journal | undefined;
  currentUserId: string;
  currentUserName: string;
  currentUserAvatarUrl?: string;
  onLockLost?: (elementId: string, lockedByOther: ElementLockInfo | null) => void;
}

const EMPTY_LOCKS: ElementLocksMap = {};

const WARNING_DEBOUNCE_MS = 2200;
const WARNING_AUTO_HIDE_MS = 3200;

export function useElementLocks({
  journalId,
  pageId,
  journal,
  currentUserId,
  currentUserName,
  currentUserAvatarUrl,
  onLockLost,
}: UseElementLocksParams) {
  const isSharedJournal = Boolean(
    journal &&
      (journal.visibility === 'shared' ||
        journal.isSharedWithMe ||
        (journal.collaborators?.length ?? 0) > 0)
  );

  const isLockingEnabled = Boolean(
    isSharedJournal &&
      isSupabaseConfigured() &&
      isUuid(journalId) &&
      isUuid(pageId) &&
      isUuid(currentUserId)
  );

  const [elementLocks, setElementLocks] = useState<ElementLocksMap>({});
  const [heldElementId, setHeldElementId] = useState<string | null>(null);
  const [pendingAcquireId, setPendingAcquireId] = useState<string | null>(null);
  const [lockWarning, setLockWarning] = useState<LockWarningBanner | null>(null);

  const elementLocksRef = useRef<ElementLocksMap>({});
  const heldElementIdRef = useRef<string | null>(null);
  const rowIdToElementIdRef = useRef<Record<string, string>>({});
  const inFlightAcquireRef = useRef<Map<string, Promise<AcquireLockOutcome>>>(
    new Map()
  );
  const profileCacheRef = useRef<Record<string, LockProfileFallback>>({});
  const lastWarnedAtRef = useRef<Record<string, number>>({});
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLockLostRef = useRef(onLockLost);

  useEffect(() => {
    onLockLostRef.current = onLockLost;
  }, [onLockLost]);

  useEffect(() => {
    elementLocksRef.current = elementLocks;
  }, [elementLocks]);

  useEffect(() => {
    heldElementIdRef.current = heldElementId;
  }, [heldElementId]);

  const knownProfiles = useMemo(() => {
    const map: Record<string, LockProfileFallback> = {};
    if (currentUserId) {
      map[currentUserId] = {
        name: currentUserName || 'You',
        avatarUrl: currentUserAvatarUrl,
      };
    }
    if (journal?.ownerId) {
      map[journal.ownerId] = {
        name: journal.ownerName || 'Journal Owner',
        avatarUrl: journal.ownerAvatarUrl,
      };
    }
    if (journal?.sharedBy) {
      map[journal.sharedBy.id] = {
        name: journal.sharedBy.name,
        avatarUrl: journal.sharedBy.avatarUrl,
      };
    }
    for (const col of journal?.collaborators ?? []) {
      map[col.id] = {
        name: col.name,
        avatarUrl: col.avatarUrl,
      };
    }
    return map;
  }, [currentUserAvatarUrl, currentUserId, currentUserName, journal]);

  const knownProfilesRef = useRef(knownProfiles);
  useEffect(() => {
    knownProfilesRef.current = knownProfiles;
  }, [knownProfiles]);

  const showWarning = useCallback((warning: Omit<LockWarningBanner, 'timestamp'>) => {
    const now = Date.now();
    const last = lastWarnedAtRef.current[warning.elementId] ?? 0;
    if (now - last < WARNING_DEBOUNCE_MS) {
      return;
    }
    lastWarnedAtRef.current[warning.elementId] = now;

    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }

    setLockWarning({ ...warning, timestamp: now });
    warningTimerRef.current = setTimeout(() => {
      setLockWarning(null);
      warningTimerRef.current = null;
    }, WARNING_AUTO_HIDE_MS);
  }, []);

  const dismissWarning = useCallback(() => {
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }
    setLockWarning(null);
  }, []);

  const notifyLockedByOther = useCallback(
    (lock: ElementLockInfo) => {
      showWarning({
        elementId: lock.elementId,
        title: 'Element is being edited',
        message: `${lock.username} is currently working on this element. Please try again later.`,
        username: lock.username,
        avatarUrl: lock.avatarUrl,
      });
    },
    [showWarning]
  );

  const handleLockLoss = useCallback(
    (elementId: string, lockedByOther: ElementLockInfo | null) => {
      if (heldElementIdRef.current === elementId) {
        heldElementIdRef.current = null;
        setHeldElementId(null);
      }
      setElementLocks((prev) => {
        const next = { ...prev };
        if (lockedByOther) {
          next[elementId] = lockedByOther;
        } else if (next[elementId]?.userId === currentUserId) {
          delete next[elementId];
        }
        return next;
      });
      showWarning({
        elementId,
        title: 'Editing lock lost',
        message: lockedByOther
          ? `${lockedByOther.username} is now editing this element.`
          : 'Your editing lock expired. Please select the element again to continue.',
        username: lockedByOther?.username ?? 'System',
        avatarUrl: lockedByOther?.avatarUrl,
      });
      onLockLostRef.current?.(elementId, lockedByOther);
    },
    [currentUserId, showWarning]
  );

  // Single Realtime subscription + initial lock fetch per active shared journal session
  useEffect(() => {
    if (!isLockingEnabled || !journalId) {
      heldElementIdRef.current = null;
      return;
    }

    let cancelled = false;

    void fetchJournalElementLocksRemote(journalId)
      .then((locks) => {
        if (cancelled) return;
        const nextMap: ElementLocksMap = {};
        const nextIdMap: Record<string, string> = {};
        for (const lock of locks) {
          nextMap[lock.elementId] = lock;
          if (lock.id) {
            nextIdMap[lock.id] = lock.elementId;
          }
          profileCacheRef.current[lock.userId] = {
            name: lock.username,
            avatarUrl: lock.avatarUrl,
          };
        }
        rowIdToElementIdRef.current = nextIdMap;
        setElementLocks(nextMap);
      })
      .catch(() => {
        // Realtime and acquire_element_lock remain authoritative
      });

    const unsubscribe = subscribeJournalElementLocks(journalId, {
      onLockUpsert: (row) => {
        if (cancelled) return;
        const now = Date.now();
        const expiresAt =
          Date.parse(row.expires_at) || now + ELEMENT_LOCK_DURATION_MS;
        if (expiresAt <= now) return;

        rowIdToElementIdRef.current[row.id] = row.element_id;

        const profile =
          knownProfilesRef.current[row.user_id] ??
          profileCacheRef.current[row.user_id];
        const info: ElementLockInfo = {
          id: row.id,
          journalId: row.journal_id,
          elementId: row.element_id,
          userId: row.user_id,
          username: profile?.name ?? 'Collaborator',
          avatarUrl: profile?.avatarUrl,
          lockedAt: Date.parse(row.locked_at) || now,
          expiresAt,
          updatedAt: Date.parse(row.updated_at) || now,
        };

        setElementLocks((prev) => ({
          ...prev,
          [row.element_id]: info,
        }));

        if (
          heldElementIdRef.current === row.element_id &&
          row.user_id !== currentUserId
        ) {
          handleLockLoss(row.element_id, info);
        }

        if (!profile) {
          void fetchLockOwnerProfileRemote(row.user_id).then((fetched) => {
            if (!fetched || cancelled) return;
            profileCacheRef.current[row.user_id] = fetched;
            setElementLocks((prev) => {
              const existing = prev[row.element_id];
              if (!existing || existing.userId !== row.user_id) return prev;
              return {
                ...prev,
                [row.element_id]: {
                  ...existing,
                  username: fetched.name,
                  avatarUrl: fetched.avatarUrl,
                },
              };
            });
          });
        }
      },
      onLockDelete: (oldRow) => {
        if (cancelled) return;
        const resolvedElementId =
          oldRow.element_id ??
          (oldRow.id ? rowIdToElementIdRef.current[oldRow.id] : undefined);
        if (!resolvedElementId) return;

        if (oldRow.id) {
          delete rowIdToElementIdRef.current[oldRow.id];
        }

        setElementLocks((prev) => {
          const existing = prev[resolvedElementId];
          if (!existing) return prev;
          if (oldRow.id && existing.id && existing.id !== oldRow.id) {
            return prev;
          }
          const next = { ...prev };
          delete next[resolvedElementId];
          return next;
        });

        if (
          heldElementIdRef.current === resolvedElementId &&
          (!oldRow.user_id || oldRow.user_id === currentUserId)
        ) {
          // Only treat as unexpected lock loss if another action didn't already release it
          // (releaseLock clears heldElementIdRef synchronously before RPC).
          handleLockLoss(resolvedElementId, null);
        }
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
      void releaseMyJournalElementLocksRemote(journalId);
      heldElementIdRef.current = null;
      setHeldElementId(null);
      setElementLocks({});
    };
  }, [currentUserId, handleLockLoss, isLockingEnabled, journalId]);

  // Prune expired locks & watch own lock expiration
  useEffect(() => {
    if (!isLockingEnabled) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const currentMap = elementLocksRef.current;
      let changed = false;
      const nextMap: ElementLocksMap = {};
      for (const [elId, lock] of Object.entries(currentMap)) {
        if (lock.expiresAt > now) {
          nextMap[elId] = lock;
        } else {
          changed = true;
        }
      }
      if (changed) {
        setElementLocks(nextMap);
      }

      const activeId = heldElementIdRef.current;
      if (activeId) {
        const myLock = nextMap[activeId];
        if (!myLock || myLock.userId !== currentUserId) {
          handleLockLoss(activeId, myLock ?? null);
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [currentUserId, handleLockLoss, isLockingEnabled]);

  // Heartbeat renewal every 10s while the current user holds an active lock
  useEffect(() => {
    if (!isLockingEnabled || !journalId || !heldElementId) return;

    const runHeartbeat = async () => {
      if (heldElementIdRef.current !== heldElementId) return;
      try {
        const res = await renewElementLockRemote(journalId, heldElementId);
        if (heldElementIdRef.current !== heldElementId) return;
        if (res.success && res.expiresAt) {
          setElementLocks((prev) => {
            const existing = prev[heldElementId];
            if (!existing || existing.userId !== currentUserId) return prev;
            return {
              ...prev,
              [heldElementId]: {
                ...existing,
                expiresAt: res.expiresAt!,
                updatedAt: Date.now(),
              },
            };
          });
        } else {
          handleLockLoss(heldElementId, res.lockedByOther);
        }
      } catch {
        const currentLock = elementLocksRef.current[heldElementId];
        if (!currentLock || Date.now() >= currentLock.expiresAt) {
          handleLockLoss(heldElementId, null);
        }
      }
    };

    const timer = setInterval(() => {
      void runHeartbeat();
    }, ELEMENT_LOCK_HEARTBEAT_MS);

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && heldElementIdRef.current === heldElementId) {
        void runHeartbeat();
      }
    });

    return () => {
      clearInterval(timer);
      appSub.remove();
    };
  }, [currentUserId, handleLockLoss, heldElementId, isLockingEnabled, journalId]);

  useEffect(() => {
    return () => {
      if (warningTimerRef.current) {
        clearTimeout(warningTimerRef.current);
      }
    };
  }, []);

  const getActiveLock = useCallback((elementId: string): ElementLockInfo | null => {
    const lock = elementLocksRef.current[elementId];
    if (!lock) return null;
    if (lock.expiresAt <= Date.now()) return null;
    return lock;
  }, []);

  const getLockByOther = useCallback(
    (elementId: string): ElementLockInfo | null => {
      if (!isLockingEnabled) return null;
      const lock = getActiveLock(elementId);
      if (!lock || lock.userId === currentUserId) return null;
      return lock;
    },
    [currentUserId, getActiveLock, isLockingEnabled]
  );

  const isLockedByMe = useCallback(
    (elementId: string): boolean => {
      if (!isLockingEnabled) return true;
      if (heldElementIdRef.current === elementId) {
        const lock = getActiveLock(elementId);
        return Boolean(lock && lock.userId === currentUserId);
      }
      return false;
    },
    [currentUserId, getActiveLock, isLockingEnabled]
  );

  const clearLocalHeldLock = useCallback(
    (elementId?: string) => {
      const targetId = elementId ?? heldElementIdRef.current;
      if (!targetId) return;

      if (heldElementIdRef.current === targetId) {
        heldElementIdRef.current = null;
        setHeldElementId(null);
      }

      setElementLocks((prev) => {
        const existing = prev[targetId];
        if (!existing || existing.userId !== currentUserId) return prev;
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
    },
    [currentUserId]
  );

  const releaseLock = useCallback(
    async (elementId?: string) => {
      const targetId = elementId ?? heldElementIdRef.current;
      if (!targetId) return;

      clearLocalHeldLock(targetId);

      if (isLockingEnabled && journalId) {
        try {
          await releaseElementLockRemote(journalId, targetId);
        } catch {
          // Expiration (30s) acts as fallback if release request fails
        }
      }
    },
    [clearLocalHeldLock, isLockingEnabled, journalId]
  );

  const releaseAllLocks = useCallback(async () => {
    const prevHeld = heldElementIdRef.current;
    heldElementIdRef.current = null;
    setHeldElementId(null);

    if (prevHeld) {
      setElementLocks((prev) => {
        const next = { ...prev };
        for (const [elId, lock] of Object.entries(next)) {
          if (lock.userId === currentUserId) {
            delete next[elId];
          }
        }
        return next;
      });
    }

    if (isLockingEnabled && journalId) {
      await releaseMyJournalElementLocksRemote(journalId).catch(() => 0);
    }
  }, [currentUserId, isLockingEnabled, journalId]);

  const acquireLock = useCallback(
    async (
      elementId: string,
      options?: { ensureElementSynced?: () => Promise<boolean> }
    ): Promise<AcquireLockOutcome> => {
      if (!isLockingEnabled || !journalId) {
        return { acquired: true };
      }

      const existingOther = getLockByOther(elementId);
      if (existingOther) {
        notifyLockedByOther(existingOther);
        return {
          acquired: false,
          lockedByOther: existingOther,
          reason: 'locked_by_other',
        };
      }

      const existingInFlight = inFlightAcquireRef.current.get(elementId);
      if (existingInFlight) {
        return existingInFlight;
      }

      const task = (async (): Promise<AcquireLockOutcome> => {
        setPendingAcquireId(elementId);
        try {
          let res = await acquireElementLockRemote(journalId, elementId);
          if (res.reason === 'element_not_found' && options?.ensureElementSynced) {
            const synced = await options.ensureElementSynced();
            if (synced) {
              res = await acquireElementLockRemote(journalId, elementId);
            }
          }

          if (res.success && res.lock) {
            const prevHeld = heldElementIdRef.current;
            if (prevHeld && prevHeld !== elementId) {
              void releaseLock(prevHeld);
            }

            heldElementIdRef.current = elementId;
            setHeldElementId(elementId);
            if (res.lock.id) {
              rowIdToElementIdRef.current[res.lock.id] = elementId;
            }
            setElementLocks((prev) => ({
              ...prev,
              [elementId]: res.lock!,
            }));
            return { acquired: true };
          }

          if (res.reason === 'locked_by_other' && res.lock) {
            if (res.lock.id) {
              rowIdToElementIdRef.current[res.lock.id] = elementId;
            }
            setElementLocks((prev) => ({
              ...prev,
              [elementId]: res.lock!,
            }));
            notifyLockedByOther(res.lock);
            return {
              acquired: false,
              lockedByOther: res.lock,
              reason: 'locked_by_other',
            };
          }

          if (res.reason === 'not_authorized') {
            showWarning({
              elementId,
              title: 'Cannot edit element',
              message: 'You do not have permission to edit this element.',
              username: currentUserName || 'Owner',
            });
          } else {
            showWarning({
              elementId,
              title: 'Unable to lock element',
              message: 'Please check your connection and try again.',
              username: currentUserName || 'You',
            });
          }

          return {
            acquired: false,
            reason: res.reason,
          };
        } catch {
          showWarning({
            elementId,
            title: 'Connection needed',
            message: 'Unable to verify element lock. Please try again.',
            username: currentUserName || 'You',
          });
          return { acquired: false, reason: 'error' };
        } finally {
          inFlightAcquireRef.current.delete(elementId);
          setPendingAcquireId((curr) => (curr === elementId ? null : curr));
        }
      })();

      inFlightAcquireRef.current.set(elementId, task);
      return task;
    },
    [
      currentUserName,
      getLockByOther,
      isLockingEnabled,
      journalId,
      notifyLockedByOther,
      releaseLock,
      showWarning,
    ]
  );

  return {
    isLockingEnabled,
    elementLocks: isLockingEnabled ? elementLocks : EMPTY_LOCKS,
    heldElementId: isLockingEnabled ? heldElementId : null,
    pendingAcquireId: isLockingEnabled ? pendingAcquireId : null,
    lockWarning,
    dismissWarning,
    getActiveLock,
    getLockByOther,
    isLockedByMe,
    notifyLockedByOther,
    acquireLock,
    clearLocalHeldLock,
    releaseLock,
    releaseAllLocks,
  };
}
