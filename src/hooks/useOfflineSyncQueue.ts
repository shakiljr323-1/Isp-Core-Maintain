import { useCallback, useEffect, useState } from 'react';
import { opsFieldApi, type OfflineSyncQueueItem } from '../api/client';
import { useOnlineStatus } from './usePWAInstall';

const QUEUE_STORAGE_KEY = 'fibercore_field_offline_queue_v1';
const QUEUE_EVENT = 'fibercore-offline-queue-updated';

function readStoredQueue(): OfflineSyncQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineSyncQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeStoredQueue(items: OfflineSyncQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(items.slice(0, 50)));
    window.dispatchEvent(new CustomEvent(QUEUE_EVENT));
  } catch {
    // Storage quota or private mode fallback
  }
}

export function enqueueFieldOfflineAction(
  payload: Omit<OfflineSyncQueueItem, 'clientQueueId' | 'capturedAt'>
): OfflineSyncQueueItem {
  const entry: OfflineSyncQueueItem = {
    ...payload,
    clientQueueId: `oq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    capturedAt: new Date().toISOString(),
  };
  const current = readStoredQueue();
  writeStoredQueue([entry, ...current]);
  return entry;
}

export function useOfflineSyncQueue(
  token?: string,
  onSynced?: (message: string) => void
) {
  const isOnline = useOnlineStatus();
  const [queue, setQueue] = useState<OfflineSyncQueueItem[]>(() => readStoredQueue());
  const [syncing, setSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setQueue(readStoredQueue());
    window.addEventListener(QUEUE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(QUEUE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const addQueueItem = useCallback(
    (payload: Omit<OfflineSyncQueueItem, 'clientQueueId' | 'capturedAt'>) => {
      const created = enqueueFieldOfflineAction(payload);
      setQueue(readStoredQueue());
      return created;
    },
    []
  );

  const removeQueueItem = useCallback((clientQueueId: string) => {
    const next = readStoredQueue().filter((item) => item.clientQueueId !== clientQueueId);
    writeStoredQueue(next);
    setQueue(next);
  }, []);

  const syncNow = useCallback(async () => {
    const pending = readStoredQueue();
    if (!token || !isOnline || pending.length === 0 || syncing) return null;
    setSyncing(true);
    try {
      const res = await opsFieldApi.syncOfflineBatch(token, pending);
      const syncedSet = new Set(res.syncedIds);
      const remaining = readStoredQueue().filter((item) => !syncedSet.has(item.clientQueueId));
      writeStoredQueue(remaining);
      setQueue(remaining);
      setLastSyncMessage(res.message);
      onSynced?.(res.message);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Offline queue sync failed.';
      setLastSyncMessage(msg);
      return null;
    } finally {
      setSyncing(false);
    }
  }, [token, isOnline, syncing, onSynced]);

  // Automatically replay queued field actions when connectivity returns
  useEffect(() => {
    if (isOnline && token && queue.length > 0 && !syncing) {
      void syncNow();
    }
  }, [isOnline, token, queue.length, syncing, syncNow]);

  return {
    isOnline,
    queue,
    syncing,
    lastSyncMessage,
    addQueueItem,
    removeQueueItem,
    syncNow,
  };
}
