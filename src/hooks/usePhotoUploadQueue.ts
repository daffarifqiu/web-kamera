// Lokasi: src/hooks/usePhotoUploadQueue.ts
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getAllQueuedPhotos,
  incrementRetryCount,
  removeQueuedPhoto,
} from '@/lib/offlineQueue';

interface UsePhotoUploadQueueOptions {
  slug: string;
  onRemainingShotsSync?: (remainingShots: number) => void;
}

export function usePhotoUploadQueue({
  slug,
  onRemainingShotsSync,
}: UsePhotoUploadQueueOptions) {
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(true);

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

  const processQueue = useCallback(async () => {
    if (!slug || isProcessingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      return;
    }

    isProcessingRef.current = true;
    setIsSyncing(true);

    try {
      const queue = await getAllQueuedPhotos(slug);
      setPendingCount(queue.length);

      for (const item of queue) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsOnline(false);
          break;
        }

        try {
          // 1. Klaim slot jepretan & minta 2 Pre-signed URL dari server
          const ticketRes = await fetch(`/api/events/${item.slug}/upload-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              eventId: item.eventId,
              sessionToken: item.sessionToken,
              photoId: item.id,
              filterUsed: item.filterUsed,
            }),
          });

          // Jika kuota jepretan habis atau acara sudah kedaluwarsa, keluarkan dari antrean
          if (ticketRes.status === 403 || ticketRes.status === 404) {
            await removeQueuedPhoto(item.id);
            await refreshPendingCount();
            continue;
          }

          if (!ticketRes.ok) {
            throw new Error(`Server error: ${ticketRes.status}`);
          }

          const { originalUploadUrl, previewUploadUrl, remainingShots } =
            await ticketRes.json();

          // 2. Unggah file Master Original & file Preview secara paralel ke Cloudflare R2
          const [origRes, prevRes] = await Promise.all([
            fetch(originalUploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': 'image/jpeg' },
              body: item.originalBlob,
            }),
            fetch(previewUploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': 'image/jpeg' },
              body: item.previewBlob,
            }),
          ]);

          if (!origRes.ok || !prevRes.ok) {
            throw new Error('Gagal mengunggah file ke Cloudflare R2');
          }

          // 3. Hapus dari IndexedDB setelah kedua file sukses tersimpan di R2
          await removeQueuedPhoto(item.id);
          await refreshPendingCount();

          if (typeof remainingShots === 'number' && onRemainingRef.current) {
            onRemainingRef.current(remainingShots);
          }
        } catch {
          await incrementRetryCount(item.id);
          // Hentikan loop sementara jika jaringan sedang bermasalah; akan dicoba ulang otomatis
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

    setIsOnline(navigator.onLine);
    void processQueue();

    const handleOnline = () => {
      setIsOnline(true);
      void processQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleQueueUpdated = () => {
      void refreshPendingCount();
      if (navigator.onLine) {
        void processQueue();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('dispo-queue-updated', handleQueueUpdated);

    // Pengecekan berkala setiap 12 detik untuk mencoba ulang antrean yang tertunda
    const intervalId = window.setInterval(() => {
      if (navigator.onLine) {
        void processQueue();
      }
    }, 12000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('dispo-queue-updated', handleQueueUpdated);
      window.clearInterval(intervalId);
    };
  }, [processQueue, refreshPendingCount]);

  return {
    pendingCount,
    isSyncing,
    isOnline,
    triggerSync: processQueue,
  };
}