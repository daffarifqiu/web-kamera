'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import DisposableCamera, { KumaFrameTheme } from '@/components/DisposableCamera';
import { getAllQueuedPhotos } from '@/lib/offlineQueue';

interface EventMeta {
  title: string;
  eventDate: string;
  eventCategory: string;
  revealMode: 'live' | 'locked' | 'scheduled';
  revealAt: string | null;
  isVaultLocked: boolean;
  lockedPreset: string | null;
  frameTheme: KumaFrameTheme;
  guestGalleryMode: 'own_only' | 'all_photos';
  shotsPerGuest: number;
}

interface EventSessionData {
  ok: boolean;
  event_id: string;
  title: string;
  shots_per_guest: number;
  shots_used: number;
  remaining_shots: number;
  guest_gallery_mode: 'own_only' | 'all_photos';
  guestName?: string;
  eventMeta?: EventMeta | null;
  error?: string;
}

interface GuestPhotoItem {
  id: string;
  isMine: boolean;
  guestName: string;
  preset: string;
  createdAt: string;
  previewUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

const CATEGORY_BADGES: Record<string, string> = {
  wedding: 'THE WEDDING OF',
  engagement: 'ENGAGEMENT CELEBRATION',
  birthday: 'BIRTHDAY CELEBRATION',
  corporate: 'SPECIAL GATHERING',
  family: 'FAMILY MOMENT',
};

function formatScheduleWIB(iso?: string | null): string {
  if (!iso) return 'menunggu host membuka Kuma Vault';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'sesuai jadwal host';
  return d.toLocaleString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' WIB';
}

function GuestEventContent() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [status, setStatus] = useState<'loading' | 'in_app_browser' | 'error' | 'ready'>(
    'loading'
  );
  const [errorCode, setErrorCode] = useState<string>('DEFAULT');
  const [sessionData, setSessionData] = useState<EventSessionData | null>(null);

  // Layar Sambutan Tamu (Guest Check-in)
  const [guestName, setGuestName] = useState<string>('');
  const [nameInput, setNameInput] = useState<string>('');
  const [hasCheckedIn, setHasCheckedIn] = useState<boolean>(false);
  const [savingName, setSavingName] = useState<boolean>(false);

  // Tab Kamera vs Kuma Vault
  const [activeTab, setActiveTab] = useState<'camera' | 'vault'>('camera');
  const [effectiveRemainingShots, setEffectiveRemainingShots] = useState<number>(24);

  // State Kuma Vault
  const [galleryMode, setGalleryMode] = useState<'own_only' | 'all_photos'>('own_only');
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(false);
  const [revealAt, setRevealAt] = useState<string | null>(null);
  const [frameTheme, setFrameTheme] = useState<KumaFrameTheme>('paper');
  const [vaultFilter, setVaultFilter] = useState<'all' | 'mine'>('all');
  const [galleryPhotos, setGalleryPhotos] = useState<GuestPhotoItem[]>([]);
  const [myLockedCount, setMyLockedCount] = useState<number>(0);
  const [loadingGallery, setLoadingGallery] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const getToken = useCallback(() => {
    if (!slug) return '';
    const key = `dispo_token_${slug}`;
    let token = localStorage.getItem(key);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(key, token);
    }
    return token;
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    const initGuestSession = async () => {
      try {
        const ua = navigator.userAgent || '';
        const isInApp = /Instagram|FBAN|FBAV|TikTok|BytedanceWebview|Line\//i.test(ua);
        if (isInApp) {
          setStatus('in_app_browser');
          return;
        }

        const savedLocalName = localStorage.getItem(`kuma_guest_name_${slug}`) || '';
        if (savedLocalName) {
          setGuestName(savedLocalName);
          setNameInput(savedLocalName);
          setHasCheckedIn(true);
        }

        const token = getToken();
        const res = await fetch(`/api/events/${slug}/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionToken: token,
            ...(savedLocalName ? { guestName: savedLocalName } : {}),
          }),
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
        if (data.guestName) {
          setGuestName(data.guestName);
          setNameInput(data.guestName);
          setHasCheckedIn(true);
        }

        const meta = data.eventMeta;
        setGalleryMode(meta?.guestGalleryMode || data.guest_gallery_mode || 'own_only');
        setIsVaultLocked(Boolean(meta?.isVaultLocked));
        setRevealAt(meta?.revealAt || null);
        setFrameTheme(meta?.frameTheme || 'paper');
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

  const handleGuestCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slug) return;
    const clean = nameInput.trim();
    if (!clean) return;

    setSavingName(true);
    try {
      localStorage.setItem(`kuma_guest_name_${slug}`, clean);
      setGuestName(clean);
      await fetch(`/api/events/${slug}/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken: getToken(),
          guestName: clean,
        }),
      });
      setHasCheckedIn(true);
    } finally {
      setSavingName(false);
    }
  };

  const loadGuestVault = useCallback(async () => {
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
        setIsVaultLocked(Boolean(data.isVaultLocked));
        setRevealAt(data.revealAt || null);
        setFrameTheme(data.frameTheme || 'paper');
        setGalleryMode(data.mode || 'own_only');
        setMyLockedCount(data.myPhotoCount || 0);
        setGalleryPhotos(data.photos || []);
      }
    } finally {
      setLoadingGallery(false);
    }
  }, [slug, getToken]);

  const displayedPhotos =
    galleryMode === 'all_photos' && vaultFilter === 'mine'
      ? galleryPhotos.filter((p) => p.isMine)
      : galleryPhotos;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev !== null && prev < displayedPhotos.length - 1 ? prev + 1 : prev
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, displayedPhotos.length]);

  // 1. Peringatan In-App Browser (Instagram / TikTok / LINE)
  if (status === 'in_app_browser') {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 text-center space-y-4 shadow-lg">
          <span className="inline-block font-mono text-xs px-3 py-1 rounded-full bg-[#B83A2D]/15 text-[#B83A2D] font-semibold">
            PERHATIAN BROWSER
          </span>
          <h1 className="font-serif text-3xl text-[#1C1B19]">Buka di Safari atau Chrome</h1>
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
            Browser bawaan media sosial membatasi akses kamera. Ketuk ikon{' '}
            <strong className="text-[#1C1B19]">titik tiga (•••)</strong> di pojok kanan atas
            lalu pilih{' '}
            <strong className="text-[#B83A2D]">Buka di Browser / Safari</strong>.
          </p>
        </div>
      </main>
    );
  }

  // 2. Loading
  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-[#1C1B19] text-[#F7F4EF] flex flex-col items-center justify-center gap-2">
        <span className="font-bold text-xl">
          kuma<span className="text-[#B83A2D]">.</span>
        </span>
        <p className="text-xs font-mono text-[#A8A29E]">Menyiapkan roll film...</p>
      </main>
    );
  }

  // 3. Acara Tidak Tersedia / Kuota Penuh
  if (status === 'error' || !sessionData || !slug) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-6 text-center">
        <div className="max-w-sm w-full bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 space-y-3">
          <span className="inline-block font-mono text-xs px-3 py-1 rounded-full bg-[#B83A2D]/15 text-[#B83A2D] font-semibold">
            {errorCode === 'GUEST_QUOTA_FULL' ? 'KUOTA PENUH' : 'TIDAK TERSEDIA'}
          </span>
          <h1 className="font-serif text-3xl text-[#1C1B19]">
            {errorCode === 'GUEST_QUOTA_FULL'
              ? 'Kuota Kamera Tamu Penuh'
              : 'Acara Tidak Tersedia'}
          </h1>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Pastikan QR Code valid dan masa aktif acara masih berlaku.
          </p>
        </div>
      </main>
    );
  }

  const meta = sessionData.eventMeta;
  const maxShots = meta?.shotsPerGuest || sessionData.shots_per_guest || 24;
  const categoryBadge =
    CATEGORY_BADGES[meta?.eventCategory || 'wedding'] || 'SPECIAL MOMENT';

  // 4. Layar Sambutan Tamu (Guest Check-in)
  if (!hasCheckedIn) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex flex-col justify-between p-6">
        <div className="max-w-md w-full mx-auto pt-4 flex items-center justify-between">
          <span className="font-bold text-xl tracking-tight">
            kuma<span className="text-[#B83A2D]">.</span>
          </span>
          <span className="font-mono text-[11px] px-3 py-1 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-[#57534E]">
            {maxShots} EXP / TAMU
          </span>
        </div>

        <div className="max-w-md w-full mx-auto my-auto py-8 space-y-6">
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-8 text-center space-y-3">
            <span className="font-mono text-[11px] tracking-widest text-[#B83A2D] font-semibold">
              {categoryBadge}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1B19] leading-tight">
              {meta?.title || sessionData.title}
            </h1>
            {meta?.eventDate && (
              <p className="font-mono text-xs text-[#57534E]">{meta.eventDate}</p>
            )}
          </div>

          <form onSubmit={handleGuestCheckIn} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1C1B19]">
                Siapa nama panggilanmu?
              </label>
              <input
                type="text"
                required
                maxLength={35}
                placeholder="Contoh: Dimas / Sahabat Kuliah"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full px-4 py-3.5 rounded-2xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-sm outline-none"
              />
              <p className="text-[11px] text-[#57534E]">
                Namamu akan tampil sebagai kredit pemotret di album pengantin.
              </p>
            </div>

            <div className="bg-[#EFECE6]/70 border border-[#DFD9CE] rounded-2xl p-3.5 flex items-center justify-between text-xs">
              <span className="text-[#57534E]">Jatah roll kameramu:</span>
              <span className="font-mono font-semibold text-[#1C1B19]">
                {maxShots} Jepretan Analog
              </span>
            </div>

            <button
              type="submit"
              disabled={savingName || !nameInput.trim()}
              className="w-full py-4 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-sm transition shadow-md disabled:opacity-50"
            >
              {savingName ? 'Menyiapkan Kamera...' : 'Ambil Kameramu →'}
            </button>
          </form>
        </div>

        <p className="text-center font-mono text-[11px] text-[#78716C]">
          Tanpa unduh aplikasi • Tersimpan otomatis
        </p>
      </main>
    );
  }

  // 5. Layar Utama: Kamera Aktif atau Kuma Vault
  const isLightVaultView = activeTab === 'vault' && !isVaultLocked;

  return (
    <main
      className={`min-h-screen transition-colors ${
        isLightVaultView ? 'bg-[#F7F4EF] text-[#1C1B19]' : 'bg-[#1C1B19] text-[#F7F4EF]'
      }`}
    >
      {/* Header Navigasi Atas */}
      <div className="max-w-md mx-auto pt-3 px-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-base shrink-0">
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
            <span
              className={`text-xs truncate ${
                isLightVaultView ? 'text-[#57534E]' : 'text-[#A8A29E]'
              }`}
            >
              • {meta?.title || sessionData.title}
            </span>
          </div>
          <span
            className={`text-[11px] font-mono shrink-0 ${
              isLightVaultView ? 'text-[#57534E]' : 'text-[#A8A29E]'
            }`}
          >
            @{guestName}
          </span>
        </div>

        {/* Switch Tab: Kamera vs Kuma Vault */}
        <div
          className={`grid grid-cols-2 p-1 rounded-full border ${
            isLightVaultView
              ? 'bg-[#EFECE6] border-[#DFD9CE]'
              : 'bg-[#2B2926] border-white/10'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`py-1.5 text-xs font-semibold rounded-full transition ${
              activeTab === 'camera'
                ? 'bg-[#B83A2D] text-[#F7F4EF]'
                : isLightVaultView
                ? 'text-[#57534E]'
                : 'text-[#A8A29E]'
            }`}
          >
            Kamera Bidik
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('vault');
              void loadGuestVault();
            }}
            className={`py-1.5 text-xs font-semibold rounded-full transition ${
              activeTab === 'vault'
                ? 'bg-[#B83A2D] text-[#F7F4EF]'
                : isLightVaultView
                ? 'text-[#57534E]'
                : 'text-[#A8A29E]'
            }`}
          >
            Kuma Vault
          </button>
        </div>
      </div>

      {/* Konten Tab */}
      {activeTab === 'camera' ? (
        <DisposableCamera
          slug={slug}
          eventId={sessionData.event_id}
          initialRemainingShots={effectiveRemainingShots}
          maxShots={maxShots}
          guestName={guestName}
          lockedPreset={meta?.lockedPreset || null}
          frameTheme={frameTheme}
          onRemainingChange={(next) => setEffectiveRemainingShots(next)}
          onOpenVault={() => {
            setActiveTab('vault');
            void loadGuestVault();
          }}
        />
      ) : isVaultLocked ? (
        /* Kondisi 3A: Kuma Vault Terkunci (Reveal Later) */
        <div className="max-w-md mx-auto px-4 pt-8 pb-12">
          <div className="bg-[#2B2926] border border-white/10 rounded-3xl p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#B83A2D]/20 text-[#B83A2D] flex items-center justify-center mx-auto text-xl">
              🔒
            </div>
            <span className="inline-block font-mono text-[11px] px-3 py-1 rounded-full bg-[#1C1B19] text-amber-300">
              KUMA VAULT TERKUNCI
            </span>
            <h2 className="font-serif text-3xl text-[#F7F4EF]">
              Menunggu Momen Buka Bersama
            </h2>
            <p className="text-xs text-[#A8A29E] leading-relaxed">
              Seluruh jepretan sedang diproses layaknya roll film analog. Album akan
              terbuka otomatis pada{' '}
              <strong className="text-[#F7F4EF]">{formatScheduleWIB(revealAt)}</strong>.
            </p>
            <div className="bg-[#1C1B19] border border-white/10 rounded-2xl p-4">
              <p className="font-mono text-xs text-[#F7F4EF]">
                {myLockedCount} jepretanmu sudah masuk ke roll
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('camera')}
              className="w-full py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs transition"
            >
              Kembali Memotret →
            </button>
          </div>
        </div>
      ) : (
        /* Kondisi 3B: Kuma Vault Terbuka */
        <div className="max-w-md mx-auto p-4 space-y-4">
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#1C1B19]">
                {galleryMode === 'all_photos'
                  ? 'Galeri Bersama Acara'
                  : 'Roll Pribadi Kamu'}
              </p>
              <p className="text-[11px] text-[#57534E]">
                {galleryMode === 'all_photos'
                  ? 'Menampilkan jepretan dari seluruh tamu'
                  : 'Hanya menampilkan foto dari kameramu'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadGuestVault}
              className="px-3 py-1.5 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] hover:border-[#B83A2D] text-[11px] font-semibold shrink-0"
            >
              Refresh
            </button>
          </div>

          {galleryMode === 'all_photos' && (
            <div className="grid grid-cols-2 bg-[#EFECE6] p-1 rounded-full border border-[#DFD9CE]">
              <button
                type="button"
                onClick={() => setVaultFilter('all')}
                className={`py-1.5 rounded-full text-xs font-semibold transition ${
                  vaultFilter === 'all' ? 'bg-[#1C1B19] text-[#F7F4EF]' : 'text-[#57534E]'
                }`}
              >
                Semua Tamu ({galleryPhotos.length})
              </button>
              <button
                type="button"
                onClick={() => setVaultFilter('mine')}
                className={`py-1.5 rounded-full text-xs font-semibold transition ${
                  vaultFilter === 'mine' ? 'bg-[#1C1B19] text-[#F7F4EF]' : 'text-[#57534E]'
                }`}
              >
                Foto Kamu ({galleryPhotos.filter((p) => p.isMine).length})
              </button>
            </div>
          )}

          {loadingGallery ? (
            <p className="text-center font-mono text-xs text-[#57534E] py-12">
              Membuka Kuma Vault...
            </p>
          ) : displayedPhotos.length === 0 ? (
            <div className="text-center py-12 bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 space-y-2">
              <p className="font-serif text-2xl text-[#1C1B19]">Belum Ada Foto</p>
              <p className="text-xs text-[#57534E]">
                Ambil foto di tab Kamera Bidik dan pastikan koneksi internet aktif.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pb-12">
              {displayedPhotos.map((photo, index) => (
                <div
                  key={photo.id}
                  className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl overflow-hidden flex flex-col shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    className="aspect-[3/4] bg-[#1C1B19] relative group text-left w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt="Hasil jepretan kuma."
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                    <span className="absolute bottom-2 left-2 bg-black/65 backdrop-blur-sm text-[#F7F4EF] text-[10px] px-2 py-0.5 rounded-full">
                      Oleh: {photo.isMine ? 'Kamu' : photo.guestName}
                    </span>
                  </button>
                  <a
                    href={photo.downloadUrl}
                    download
                    className="py-2.5 text-center text-xs font-semibold text-[#1C1B19] hover:bg-[#B83A2D] hover:text-[#F7F4EF] transition"
                  >
                    Simpan HD
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lightbox Resolusi Penuh */}
      {lightboxIndex !== null && displayedPhotos[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-[#1C1B19]/95 backdrop-blur-md flex flex-col justify-between p-4 text-[#F7F4EF]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full mx-auto flex items-center justify-between text-xs"
          >
            <span className="font-mono font-semibold text-amber-300">
              {lightboxIndex + 1} / {displayedPhotos.length} • Oleh:{' '}
              {displayedPhotos[lightboxIndex].guestName}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="px-3.5 py-1.5 bg-[#2B2926] hover:bg-white/15 rounded-full font-semibold"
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
                className="absolute left-2 z-10 w-10 h-10 rounded-full bg-[#2B2926]/90 border border-white/15 text-white flex items-center justify-center text-lg"
              >
                ‹
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayedPhotos[lightboxIndex].originalUrl}
              alt="Foto Resolusi Asli"
              className="max-h-[74vh] max-w-full object-contain rounded-xl shadow-2xl"
            />

            {lightboxIndex < displayedPhotos.length - 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex + 1)}
                aria-label="Foto Berikutnya"
                className="absolute right-2 z-10 w-10 h-10 rounded-full bg-[#2B2926]/90 border border-white/15 text-white flex items-center justify-center text-lg"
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
              href={displayedPhotos[lightboxIndex].downloadUrl}
              download
              className="block w-full text-center py-3.5 px-5 bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold rounded-full text-sm shadow-lg transition"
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
        <main className="min-h-screen bg-[#1C1B19] text-[#F7F4EF] flex items-center justify-center">
          <p className="text-xs font-mono text-[#A8A29E]">Menyiapkan kamera...</p>
        </main>
      }
    >
      <GuestEventContent />
    </Suspense>
  );
}