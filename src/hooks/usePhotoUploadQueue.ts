'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  getAllQueuedPhotos,
  incrementRetryCount,
  removeQueuedPhoto,
} from '@/lib/offlineQueue';

interface UsePhotoUploadQueueOptions {
  slug: string;
  onRemainingShotsSync?: (remainingShots: number) => void;
}

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

function getServerOnlineSnapshot() {
  return true;
}

export function usePhotoUploadQueue({
  slug,
  onRemainingShotsSync,
}: UsePhotoUploadQueueOptions) {
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastUploadError, setLastUploadError] = useState<string | null>(null);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const isProcessingRef = useRef<boolean>(false);
  const onRemainingRef = useRef(onRemainingShotsSync);

  useEffect(() => {
    onRemainingRef.current = onRemainingShotsSync;
  }, [onRemainingShotsSync]);

  const refreshPendingCount = useCallback(async () => {
    if (!slug) return 0;
    try {
      const items = await getAllQueuedPhotos(slug);
      setPendingCount(items.length);
      return items.length;
    } catch {
      return 0;
    }
  }, [slug]);

  const clearStuckQueue = useCallback(async () => {
    if (!slug) return;
    const items = await getAllQueuedPhotos(slug);
    for (const item of items) {
      await removeQueuedPhoto(item.id);
    }
    setLastUploadError(null);
    await refreshPendingCount();
  }, [slug, refreshPendingCount]);

  const processQueue = useCallback(async () => {
    if (!slug || isProcessingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    isProcessingRef.current = true;
    setIsSyncing(true);

    try {
      const queue = await getAllQueuedPhotos(slug);
      setPendingCount(queue.length);

      for (const item of queue) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          break;
        }

        // Buang item lama yang terlalu besar (> 4.2MB) agar tidak menyumbat Vercel 4.5MB limit
        if (item.originalBlob && item.originalBlob.size > 4_200_000) {
          await removeQueuedPhoto(item.id);
          await refreshPendingCount();
          setLastUploadError('Foto lama terlalu besar dihapus dari antrean. Silakan jepret ulang.');
          continue;
        }

        try {
          const savedName =
            typeof window !== 'undefined'
              ? localStorage.getItem(`kuma_guest_name_${item.slug}`) || ''
              : '';

          const formData = new FormData();
          formData.append('eventId', item.eventId);
          formData.append('sessionToken', item.sessionToken);
          formData.append('photoId', item.id);
          formData.append('filterUsed', item.filterUsed || 'ginger');
          if (savedName) {
            formData.append('guestName', savedName);
          }
          formData.append('originalFile', item.originalBlob, `${item.id}.jpg`);
          formData.append(
            'previewFile',
            item.previewBlob || item.originalBlob,
            `${item.id}-prev.jpg`
          );

          const uploadRes = await fetch(`/api/events/${item.slug}/upload-url`, {
            method: 'POST',
            body: formData,
          });

          if (uploadRes.status === 403 || uploadRes.status === 404 || uploadRes.status === 413) {
            await removeQueuedPhoto(item.id);
            await refreshPendingCount();
            if (uploadRes.status === 413) {
              setLastUploadError('Ukuran foto melebihi batas server.');
            }
            continue;
          }

          if (!uploadRes.ok) {
            let serverMsg = `HTTP ${uploadRes.status}`;
            try {
              const errJson = await uploadRes.json();
              if (errJson?.error) serverMsg = errJson.error;
            } catch {}
            throw new Error(serverMsg);
          }

          const { remainingShots } = await uploadRes.json();

          setLastUploadError(null);
          await removeQueuedPhoto(item.id);
          await refreshPendingCount();

          if (typeof remainingShots === 'number' && onRemainingRef.current) {
            onRemainingRef.current(remainingShots);
          }
        } catch (err) {
          setLastUploadError(err instanceof Error ? err.message : 'Gagal mengunggah');
          await incrementRetryCount(item.id);
          break;
        }
      }
    } finally {
      isProcessingRef.current = false;
      setIsSyncing(false);
      await refreshPendingCount();
    }
  }, [slug, refreshPendingCount]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initialTimer = window.setTimeout(() => {
      void processQueue();
    }, 0);

    const handleOnline = () => {
      void processQueue();
    };

    const handleQueueUpdated = () => {
      void refreshPendingCount();
      if (navigator.onLine) {
        void processQueue();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('dispo-queue-updated', handleQueueUpdated);

    const intervalId = window.setInterval(() => {
      if (navigator.onLine) {
        void processQueue();
      }
    }, 8000);

    return () => {
      window.clearTimeout(initialTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('dispo-queue-updated', handleQueueUpdated);
      window.clearInterval(intervalId);
    };
  }, [processQueue, refreshPendingCount]);

  return {
    pendingCount,
    isSyncing,
    isOnline,
    lastUploadError,
    triggerSync: processQueue,
    clearStuckQueue,
  };
}