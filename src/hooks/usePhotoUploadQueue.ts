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

        try {
          const savedName =
            typeof window !== 'undefined'
              ? localStorage.getItem(`kuma_guest_name_${item.slug}`) || ''
              : '';

          // 1. Minta Pre-signed URLs dari server (mendukung Master HD 2-5MB tanpa limit Vercel)
          const ticketRes = await fetch(`/api/events/${item.slug}/upload-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              eventId: item.eventId,
              sessionToken: item.sessionToken,
              photoId: item.id,
              filterUsed: item.filterUsed || 'ginger',
              guestName: savedName,
            }),
          });

          if (ticketRes.status === 403 || ticketRes.status === 404) {
            await removeQueuedPhoto(item.id);
            await refreshPendingCount();
            continue;
          }

          if (!ticketRes.ok) {
            let serverMsg = `HTTP ${ticketRes.status}`;
            try {
              const errJson = await ticketRes.json();
              if (errJson?.error) serverMsg = errJson.error;
            } catch {}
            throw new Error(serverMsg);
          }

          const { originalUploadUrl, previewUploadUrl, remainingShots } =
            await ticketRes.json();

          // 2. Unggah Master HD (~2MB) & Preview ringan (~120KB) langsung ke Cloudflare R2
          const [origRes, prevRes] = await Promise.all([
            fetch(originalUploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': 'image/jpeg' },
              body: item.originalBlob,
            }),
            fetch(previewUploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': 'image/jpeg' },
              body: item.previewBlob || item.originalBlob,
            }),
          ]);

          if (!origRes.ok || !prevRes.ok) {
            // Rollback slot di database agar tidak ada gambar kosong/coret
            await fetch(
              `/api/events/${item.slug}/upload-url?photoId=${encodeURIComponent(item.id)}`,
              { method: 'DELETE' }
            );
            throw new Error(`R2 Upload gagal (${origRes.status}/${prevRes.status})`);
          }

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