// Lokasi: src/app/e/[slug]/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import DisposableCamera from '@/components/DisposableCamera';
import { getAllQueuedPhotos } from '@/lib/offlineQueue';

interface EventSessionData {
  ok: boolean;
  event_id: string;
  title: string;
  shots_per_guest: number;
  shots_used: number;
  remaining_shots: number;
  guest_gallery_mode: 'own_only' | 'all_photos';
  error?: string;
}

interface GuestPhotoItem {
  id: string;
  isMine: boolean;
  createdAt: string;
  previewUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

function GuestEventContent() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [status, setStatus] = useState<'loading' | 'in_app_browser' | 'error' | 'ready'>(
    'loading'
  );
  const [errorCode, setErrorCode] = useState<string>('DEFAULT');
  const [sessionData, setSessionData] = useState<EventSessionData | null>(null);
  const [effectiveRemainingShots, setEffectiveRemainingShots] = useState<number>(0);

  const [activeTab, setActiveTab] = useState<'camera' | 'gallery'>('camera');
  const [galleryPhotos, setGalleryPhotos] = useState<GuestPhotoItem[]>([]);
  const [galleryMode, setGalleryMode] = useState<'own_only' | 'all_photos'>('own_only');
  const [loadingGallery, setLoadingGallery] = useState<boolean>(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const getToken = useCallback(() => {
    if (!slug) return '';
    const storageKey = `dispo_token_${slug}`;
    let token = localStorage.getItem(storageKey);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(storageKey, token);
    }
    return token;
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    const initGuestSession = async () => {
      await Promise.resolve();
      const ua = navigator.userAgent || '';
      if (/Instagram|FBAN|FBAV|BytedanceWebview|musical_ly|Line/i.test(ua)) {
        if (active) setStatus('in_app_browser');
        return;
      }

      try {
        const token = getToken();
        const res = await fetch(`/api/events/${slug}/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionToken: token }),
        });

        const data: EventSessionData = await res.json();
        if (!active) return;

        if (!res.ok || !data.ok) {
          setErrorCode(data.error || 'DEFAULT');
          setStatus('error');
          return;
        }

        const pendingLocal = await getAllQueuedPhotos(slug).catch(() => []);
        if (!active) return;

        setSessionData(data);
        setGalleryMode(data.guest_gallery_mode || 'own_only');
        setEffectiveRemainingShots(Math.max(0, data.remaining_shots - pendingLocal.length));
        setStatus('ready');
      } catch {
        if (active) {
          setErrorCode('DEFAULT');
          setStatus('error');
        }
      }
    };

    void initGuestSession();
    return () => {
      active = false;
    };
  }, [slug, getToken]);

  const loadGuestGallery = useCallback(async () => {
    if (!slug) return;
    setLoadingGallery(true);
    try {
      const res = await fetch(`/api/events/${slug}/gallery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionToken: getToken() }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setGalleryMode(data.mode);
        setGalleryPhotos(data.photos || []);
      }
    } finally {
      setLoadingGallery(false);
    }
  }, [slug, getToken]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev !== null && prev < galleryPhotos.length - 1 ? prev + 1 : prev
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, galleryPhotos.length]);

  if (status === 'in_app_browser') {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-neutral-900 border border-amber-500/40 rounded-2xl p-6 space-y-3">
          <h1 className="text-lg font-bold">Buka di Safari atau Chrome</h1>
          <p className="text-sm text-neutral-300 leading-relaxed">
            Ketuk ikon <strong>titik tiga (⋮ / •••)</strong> di pojok kanan atas lalu pilih{' '}
            <strong className="text-amber-400">Buka di Browser / Safari</strong> agar kamera dapat
            digunakan.
          </p>
        </div>
      </main>
    );
  }

  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
        <p className="text-sm text-neutral-400">Menyiapkan kamera...</p>
      </main>
    );
  }

  if (status === 'error' || !sessionData || !slug) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <h1 className="text-lg font-bold text-red-400">
            {errorCode === 'GUEST_QUOTA_FULL'
              ? 'Kuota Kamera Tamu Penuh'
              : 'Acara Tidak Tersedia'}
          </h1>
          <p className="text-xs text-neutral-400 mt-2">
            Pastikan QR Code valid dan masa aktif acara masih berlaku.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <div className="max-w-md mx-auto pt-3 px-4 space-y-2">
        <p className="text-xs text-center text-neutral-400 truncate font-medium">
          {sessionData.title}
        </p>
        <div className="grid grid-cols-2 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'camera' ? 'bg-amber-500 text-black' : 'text-neutral-400'
            }`}
          >
            Kamera
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('gallery');
              void loadGuestGallery();
            }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'gallery' ? 'bg-amber-500 text-black' : 'text-neutral-400'
            }`}
          >
            Hasil Foto
          </button>
        </div>
      </div>

      {activeTab === 'camera' ? (
        <DisposableCamera
          slug={slug}
          eventId={sessionData.event_id}
          initialRemainingShots={effectiveRemainingShots}
        />
      ) : (
        <div className="max-w-md mx-auto p-4 space-y-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-3 flex items-center justify-between gap-2">
            <p className="text-xs text-neutral-300">
              {galleryMode === 'all_photos'
                ? 'Galeri Bersama: Menampilkan seluruh foto acara.'
                : 'Mode Privat: Hanya menampilkan jepretan dari HP kamu.'}
            </p>
            <button
              type="button"
              onClick={loadGuestGallery}
              className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 rounded-lg text-[11px] shrink-0"
            >
              Refresh
            </button>
          </div>

          {loadingGallery ? (
            <p className="text-center text-xs text-neutral-400 py-12">Memuat foto...</p>
          ) : galleryPhotos.length === 0 ? (
            <div className="text-center py-12 bg-neutral-900/50 border border-neutral-800 rounded-2xl p-4">
              <p className="text-sm text-neutral-400">Belum ada foto yang tersinkronisasi.</p>
              <p className="text-xs text-neutral-500 mt-1">
                Ambil foto di tab Kamera dan pastikan koneksi internet aktif.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pb-10">
              {galleryPhotos.map((photo, index) => (
                <div
                  key={photo.id}
                  className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    className="aspect-3/4 bg-black relative group text-left w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt="Hasil jepretan"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                    {photo.isMine && galleryMode === 'all_photos' && (
                      <span className="absolute top-2 left-2 bg-amber-500 text-black text-[10px] font-bold px-2 py-0.5 rounded">
                        Foto Kamu
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded">
                      Perbesar HD
                    </span>
                  </button>
                  <a
                    href={photo.downloadUrl}
                    download
                    className="py-2 text-center text-xs font-semibold bg-neutral-800 hover:bg-neutral-700"
                  >
                    Simpan HD ke HP
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {lightboxIndex !== null && galleryPhotos[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm flex flex-col justify-between p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full mx-auto flex items-center justify-between text-xs text-neutral-300"
          >
            <span className="font-mono font-bold text-amber-400">
              {lightboxIndex + 1} / {galleryPhotos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg font-semibold"
            >
              Tutup
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center my-3 min-h-0"
          >
            {lightboxIndex > 0 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex - 1)}
                aria-label="Foto Sebelumnya"
                className="absolute left-2 z-10 w-10 h-10 rounded-full bg-neutral-900/90 border border-neutral-700 text-white flex items-center justify-center text-lg"
              >
                ‹
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={galleryPhotos[lightboxIndex].originalUrl}
              alt="Foto Resolusi Asli"
              className="max-h-[74vh] max-w-full object-contain rounded-lg shadow-2xl"
            />

            {lightboxIndex < galleryPhotos.length - 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex + 1)}
                aria-label="Foto Berikutnya"
                className="absolute right-2 z-10 w-10 h-10 rounded-full bg-neutral-900/90 border border-neutral-700 text-white flex items-center justify-center text-lg"
              >
                ›
              </button>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full mx-auto pb-2"
          >
            <a
              href={galleryPhotos[lightboxIndex].downloadUrl}
              download
              className="block w-full text-center py-3 px-4 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-sm shadow-lg"
            >
              Unduh Kualitas Asli (Original HD)
            </a>
          </div>
        </div>
      )}
    </main>
  );
}

export default function GuestEventPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
          <p className="text-sm text-neutral-400">Menyiapkan kamera...</p>
        </main>
      }
    >
      <GuestEventContent />
    </Suspense>
  );
}