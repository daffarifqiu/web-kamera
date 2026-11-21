// Lokasi: src/app/dashboard/[slug]/page.tsx
'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { createClient, Session } from '@supabase/supabase-js';
import JSZip from 'jszip';

let cachedSupabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!cachedSupabase) {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co').trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
    const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key').trim().replace(/^["']+|["']+$/g, '');
    cachedSupabase = createClient(url, key);
  }
  return cachedSupabase;
}

interface PhotoItem {
  id: string;
  r2_object_key: string;
  r2_preview_key: string | null;
  filter_used: string;
  is_hidden: boolean;
  created_at: string;
  previewUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

interface DashboardResponse {
  event: {
    id: string;
    slug: string;
    title: string;
    event_date: string;
    package_tier: string;
    max_guests: number;
    guest_gallery_mode: 'own_only' | 'all_photos';
    expires_at: string;
  };
  stats: {
    activeGuests: number;
    totalPhotos: number;
    hiddenPhotos: number;
  };
  photos: PhotoItem[];
}

interface QrisCheckoutSession {
  orderId: string;
  packageName: string;
  amount: number;
  qrImageUrl: string | null;
  expiryTime: string | null;
}

type GalleryFetchResult =
  | { ok: true; data: DashboardResponse }
  | { ok: false; error: string };

const UPGRADE_PACKAGES = [
  {
    tier: 'intimate',
    name: 'Paket Intimate',
    priceLabel: 'Rp 149.000',
    guestsLabel: 'Maksimal 50 Tamu',
    shotsLabel: '25 Jepretan / Tamu (Total 1.250 Foto HD)',
    durationLabel: 'Masa aktif diperpanjang +7 Hari',
  },
  {
    tier: 'grand',
    name: 'Paket Grand Wedding',
    priceLabel: 'Rp 299.000',
    guestsLabel: 'Maksimal 150 Tamu',
    shotsLabel: '30 Jepretan / Tamu (Total 4.500 Foto HD)',
    durationLabel: 'Masa aktif diperpanjang +14 Hari',
  },
  {
    tier: 'unlimited',
    name: 'Paket Unlimited Event',
    priceLabel: 'Rp 499.000',
    guestsLabel: 'Maksimal 500 Tamu',
    shotsLabel: '50 Jepretan / Tamu (Total 25.000 Foto HD)',
    durationLabel: 'Masa aktif diperpanjang +30 Hari',
  },
];

async function fetchGalleryFromApi(
  accessToken: string,
  slug: string
): Promise<GalleryFetchResult> {
  try {
    const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const json = await res.json();

    if (!res.ok) {
      return {
        ok: false,
        error:
          json.error === 'FORBIDDEN_NOT_OWNER'
            ? 'Akun ini bukan pemilik acara tersebut.'
            : 'Gagal memuat galeri acara.',
      };
    }

    return { ok: true, data: json as DashboardResponse };
  } catch {
    return {
      ok: false,
      error: 'Terjadi gangguan jaringan saat mengambil data galeri.',
    };
  }
}

function HostGalleryDashboardContent() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [filterTab, setFilterTab] = useState<'all' | 'visible' | 'hidden'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const [isSelectMode, setIsSelectMode] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zipProgress, setZipProgress] = useState<string | null>(null);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [showUpgradeModal, setShowUpgradeModal] = useState<boolean>(false);
  const [creatingCheckoutTier, setCreatingCheckoutTier] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [qrisSession, setQrisSession] = useState<QrisCheckoutSession | null>(null);
  const [upgradeSuccessBanner, setUpgradeSuccessBanner] = useState<string | null>(null);

  const accessToken = session?.access_token;

  useEffect(() => {
    getSupabase().auth.getSession().then(({ data: { session: current } }) => {
      setSession(current);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = getSupabase().auth.onAuthStateChange((_ev, updated) => {
      setSession(updated);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!accessToken || !slug) return;
    let active = true;

    const timer = window.setTimeout(async () => {
      setIsLoadingData(true);
      setFetchError(null);

      const result = await fetchGalleryFromApi(accessToken, slug);
      if (!active) return;

      if (result.ok) {
        setData(result.data);
      } else {
        setFetchError(result.error);
      }
      setIsLoadingData(false);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [accessToken, slug]);

  useEffect(() => {
    if (!showUpgradeModal || !qrisSession || !accessToken || !slug) return;

    const baselineTier = data?.event.package_tier;
    const baselineGuests = data?.event.max_guests;

    const intervalId = window.setInterval(async () => {
      const result = await fetchGalleryFromApi(accessToken, slug);
      if (result.ok) {
        const updated = result.data;
        if (
          updated.event.package_tier !== baselineTier ||
          updated.event.max_guests !== baselineGuests
        ) {
          setData(updated);
          setQrisSession(null);
          setShowUpgradeModal(false);
          setUpgradeSuccessBanner(
            `Upgrade berhasil! Paket ${updated.event.package_tier.toUpperCase()} (${updated.event.max_guests} tamu) sudah aktif.`
          );
        }
      }
    }, 4000);

    return () => window.clearInterval(intervalId);
  }, [
    showUpgradeModal,
    qrisSession,
    accessToken,
    slug,
    data?.event.package_tier,
    data?.event.max_guests,
  ]);

  const handleManualRefresh = async () => {
    if (!accessToken || !slug) return;
    setIsLoadingData(true);
    setFetchError(null);

    const result = await fetchGalleryFromApi(accessToken, slug);
    if (result.ok) {
      setData(result.data);
    } else {
      setFetchError(result.error);
    }
    setIsLoadingData(false);
  };

  const filteredPhotos = (data?.photos || []).filter((photo) => {
    if (filterTab === 'visible') return !photo.is_hidden;
    if (filterTab === 'hidden') return photo.is_hidden;
    return true;
  });

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev !== null && prev < filteredPhotos.length - 1 ? prev + 1 : prev
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, filteredPhotos.length]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) setLoginError('Email atau password salah.');
  };

  const handleCopyGuestLink = () => {
    if (!slug) return;
    const guestUrl = `${window.location.origin}/e/${slug}`;
    void navigator.clipboard.writeText(guestUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleStartQrisUpgrade = async (packageTier: string) => {
    if (!accessToken || !slug) return;
    setCreatingCheckoutTier(packageTier);
    setCheckoutError(null);

    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ slug, packageTier }),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        setCheckoutError(json.error || 'Gagal membuat transaksi QRIS.');
        return;
      }

      setQrisSession({
        orderId: json.orderId,
        packageName: json.packageName,
        amount: json.amount,
        qrImageUrl: json.qrImageUrl,
        expiryTime: json.expiryTime,
      });
    } catch {
      setCheckoutError('Gangguan jaringan saat membuat kode QRIS.');
    } finally {
      setCreatingCheckoutTier(null);
    }
  };

  const handleChangeGuestMode = async (mode: 'own_only' | 'all_photos') => {
    if (!accessToken || !slug || !data) return;

    const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ guestGalleryMode: mode }),
    });

    if (res.ok) {
      setData({
        ...data,
        event: { ...data.event, guest_gallery_mode: mode },
      });
    }
  };

  const handleToggleHidePhoto = async (photo: PhotoItem) => {
    if (!accessToken || !slug || !data) return;
    setUpdatingId(photo.id);

    try {
      const nextHidden = !photo.is_hidden;
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ photoId: photo.id, isHidden: nextHidden }),
      });

      if (res.ok) {
        const updatedPhotos = data.photos.map((p) =>
          p.id === photo.id ? { ...p, is_hidden: nextHidden } : p
        );
        setData({
          ...data,
          stats: {
            ...data.stats,
            hiddenPhotos: updatedPhotos.filter((p) => p.is_hidden).length,
          },
          photos: updatedPhotos,
        });
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleSelectPhoto = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    if (selectedIds.size === filteredPhotos.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredPhotos.map((p) => p.id)));
    }
  };

  const downloadPhotosAsZip = async (targetPhotos: PhotoItem[], zipSuffix: string) => {
    if (!slug || targetPhotos.length === 0) return;

    setZipProgress(`Menyiapkan 0 / ${targetPhotos.length} foto HD...`);
    try {
      const zip = new JSZip();

      for (let i = 0; i < targetPhotos.length; i++) {
        const photo = targetPhotos[i];
        setZipProgress(`Mengemas ${i + 1} / ${targetPhotos.length} foto HD...`);

        const response = await fetch(photo.originalUrl);
        if (!response.ok) continue;
        const blob = await response.blob();
        const fileName = `${slug}-HD-${String(i + 1).padStart(3, '0')}.jpg`;
        zip.file(fileName, blob);
      }

      setZipProgress('Membuat file ZIP...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const blobUrl = URL.createObjectURL(zipBlob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${slug}-${zipSuffix}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      alert('Gagal mengemas file ZIP. Pastikan koneksi internet stabil.');
    } finally {
      setZipProgress(null);
    }
  };

  if (authLoading) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
        <p className="text-sm text-neutral-400">Memeriksa sesi login...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4"
        >
          <h1 className="text-xl font-bold">Masuk ke Galeri Pengantin</h1>
          {loginError && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 p-3 rounded-lg">
              {loginError}
            </p>
          )}
          <input
            type="email"
            required
            placeholder="Email pengantin"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-lg text-sm"
          >
            Buka Galeri
          </button>
        </form>
      </main>
    );
  }

  const visiblePhotos = (data?.photos || []).filter((p) => !p.is_hidden);
  const selectedPhotosList = (data?.photos || []).filter((p) => selectedIds.has(p.id));

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {upgradeSuccessBanner && (
          <div className="bg-emerald-950/70 border border-emerald-500/60 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-emerald-300">
            <p className="font-semibold">{upgradeSuccessBanner}</p>
            <button
              type="button"
              onClick={() => setUpgradeSuccessBanner(null)}
              className="px-2.5 py-1 bg-emerald-500/20 rounded-lg text-emerald-200"
            >
              Tutup
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-widest text-amber-400 font-semibold">
                Dashboard Pengantin
              </span>
              {data && (
                <span className="text-[11px] bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded uppercase">
                  Paket {data.event.package_tier} ({data.stats.activeGuests}/
                  {data.event.max_guests} Tamu)
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setQrisSession(null);
                  setCheckoutError(null);
                  setShowUpgradeModal(true);
                }}
                className="text-[11px] bg-emerald-500 hover:bg-emerald-400 text-black font-bold px-2.5 py-0.5 rounded transition"
              >
                Upgrade Kuota Tamu
              </button>
            </div>
            <h1 className="text-2xl font-bold">{data?.event.title || 'Memuat...'}</h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400 pt-0.5">
              <span>{session.user.email}</span>
              <button
                type="button"
                onClick={handleCopyGuestLink}
                className="text-amber-400 hover:underline font-medium"
              >
                {copiedLink ? 'Link Kamera Tersalin!' : `Salin Link Tamu (/e/${slug})`}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              className="px-3 py-2 text-xs bg-neutral-800 hover:bg-neutral-700 rounded-lg"
            >
              Refresh
            </button>

            <button
              type="button"
              onClick={() => {
                setIsSelectMode((prev) => !prev);
                setSelectedIds(new Set());
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border ${
                isSelectMode
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500'
                  : 'bg-neutral-800 text-white border-neutral-700 hover:bg-neutral-700'
              }`}
            >
              {isSelectMode ? 'Selesai Memilih' : 'Pilih Foto (Select)'}
            </button>

            <button
              type="button"
              disabled={Boolean(zipProgress) || visiblePhotos.length === 0}
              onClick={() => downloadPhotosAsZip(visiblePhotos, 'semua-foto-HD')}
              className="px-4 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-black rounded-lg disabled:opacity-40"
            >
              {zipProgress || `Unduh Semua ZIP (${visiblePhotos.length})`}
            </button>

            <button
              type="button"
              onClick={() => getSupabase().auth.signOut()}
              className="px-3 py-2 text-xs text-neutral-400 hover:text-white"
            >
              Keluar
            </button>
          </div>
        </div>

        {data && (
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold">Pengaturan Privasi Galeri untuk Tamu</p>
              <p className="text-xs text-neutral-400">
                Tentukan apakah tamu hanya bisa melihat foto jepretan mereka sendiri atau seluruh
                album acara.
              </p>
            </div>

            <div className="grid grid-cols-2 bg-neutral-950 p-1 rounded-xl border border-neutral-800 shrink-0">
              <button
                type="button"
                onClick={() => handleChangeGuestMode('own_only')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  data.event.guest_gallery_mode === 'own_only'
                    ? 'bg-amber-500 text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Hanya Foto Sendiri
              </button>
              <button
                type="button"
                onClick={() => handleChangeGuestMode('all_photos')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  data.event.guest_gallery_mode === 'all_photos'
                    ? 'bg-emerald-500 text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Izinkan All Photos
              </button>
            </div>
          </div>
        )}

        {isSelectMode && (
          <div className="sticky top-3 z-30 bg-neutral-900/95 backdrop-blur border border-amber-500/50 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-amber-400">
                {selectedIds.size} foto dipilih
              </span>
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="text-xs underline text-neutral-300 hover:text-white"
              >
                {selectedIds.size === filteredPhotos.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
              </button>
            </div>

            <button
              type="button"
              disabled={selectedIds.size === 0 || Boolean(zipProgress)}
              onClick={() => downloadPhotosAsZip(selectedPhotosList, 'foto-pilihan-HD')}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg text-xs disabled:opacity-40"
            >
              {zipProgress || `Unduh ${selectedIds.size} Foto Terpilih (.ZIP)`}
            </button>
          </div>
        )}

        <div className="flex gap-2 border-b border-neutral-800 pb-3">
          {[
            { key: 'all', label: `Semua (${data?.stats.totalPhotos || 0})` },
            { key: 'visible', label: `Tampil (${visiblePhotos.length})` },
            { key: 'hidden', label: `Disembunyikan (${data?.stats.hiddenPhotos || 0})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key as 'all' | 'visible' | 'hidden')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filterTab === tab.key
                  ? 'bg-amber-500 text-black'
                  : 'bg-neutral-900 text-neutral-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {fetchError && <p className="text-sm text-red-400">{fetchError}</p>}
        {isLoadingData ? (
          <p className="text-sm text-neutral-400 py-12 text-center">Memuat galeri...</p>
        ) : filteredPhotos.length === 0 ? (
          <div className="text-center py-14 bg-neutral-900/40 border border-neutral-800 rounded-2xl">
            <p className="text-sm text-neutral-400">Belum ada foto pada kategori ini.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {filteredPhotos.map((photo, index) => {
              const isSelected = selectedIds.has(photo.id);
              return (
                <div
                  key={photo.id}
                  className={`relative bg-neutral-900 border rounded-xl overflow-hidden flex flex-col transition ${
                    isSelected
                      ? 'border-amber-400 ring-2 ring-amber-400'
                      : photo.is_hidden
                      ? 'border-red-500/50 opacity-60'
                      : 'border-neutral-800'
                  }`}
                >
                  <div
                    onClick={() => {
                      if (isSelectMode) toggleSelectPhoto(photo.id);
                      else setLightboxIndex(index);
                    }}
                    className="aspect-3/4 bg-black relative cursor-pointer group"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt="Momen tamu"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />

                    {isSelectMode ? (
                      <div className="absolute top-2.5 right-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-5 h-5 accent-amber-500 rounded cursor-pointer"
                        />
                      </div>
                    ) : (
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 bg-black/75 text-white text-[11px] px-2.5 py-1 rounded-full transition">
                          Perbesar HD
                        </span>
                      </div>
                    )}

                    {photo.is_hidden && (
                      <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded">
                        Disembunyikan
                      </span>
                    )}
                  </div>

                  {!isSelectMode && (
                    <div className="p-2.5 flex items-center justify-between gap-2 bg-neutral-900">
                      <a
                        href={photo.downloadUrl}
                        download
                        className="flex-1 text-center py-1.5 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 rounded-lg"
                      >
                        Unduh HD
                      </a>
                      <button
                        type="button"
                        disabled={updatingId === photo.id}
                        onClick={() => handleToggleHidePhoto(photo)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg ${
                          photo.is_hidden
                            ? 'bg-emerald-600/20 text-emerald-400'
                            : 'bg-red-600/20 text-red-400'
                        }`}
                      >
                        {photo.is_hidden ? 'Tampilkan' : 'Sembunyikan'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showUpgradeModal && (
        <div
          onClick={() => setShowUpgradeModal(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5 shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-wider text-amber-400 font-bold">
                  Upgrade Kapasitas Acara
                </span>
                <h2 className="text-xl font-bold mt-0.5">
                  {qrisSession ? 'Scan QRIS untuk Menyelesaikan Pembayaran' : 'Pilih Paket Acara'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-lg text-xs font-semibold"
              >
                Tutup
              </button>
            </div>

            {checkoutError && (
              <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 p-3 rounded-xl">
                {checkoutError}
              </p>
            )}

            {qrisSession ? (
              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-6 text-center space-y-4">
                <div>
                  <p className="text-xs text-neutral-400">{qrisSession.packageName}</p>
                  <p className="text-2xl font-extrabold text-amber-400 mt-0.5">
                    Rp {qrisSession.amount.toLocaleString('id-ID')}
                  </p>
                  <p className="text-[11px] font-mono text-neutral-500 mt-1">
                    Order ID: {qrisSession.orderId}
                  </p>
                </div>

                {qrisSession.qrImageUrl ? (
                  <div className="bg-white p-3 rounded-2xl inline-block mx-auto shadow-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrisSession.qrImageUrl}
                      alt="QRIS Pembayaran"
                      className="w-56 h-56 object-contain"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-amber-400">
                    QRIS berhasil dibuat, namun URL gambar tidak tersedia dari Midtrans.
                  </p>
                )}

                <p className="text-xs text-neutral-300 max-w-md mx-auto leading-relaxed">
                  Scan kode QRIS di atas menggunakan aplikasi <strong>BCA, Mandiri, BNI, BRI, GoPay, OVO, DANA, atau ShopeePay</strong>. Kuota acara akan aktif otomatis setelah pembayaran berhasil.
                </p>

                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setQrisSession(null)}
                    className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-semibold"
                  >
                    Ganti Paket
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleManualRefresh()}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-bold"
                  >
                    Cek Status Pembayaran
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {UPGRADE_PACKAGES.map((pkg) => {
                  const isCurrent = data?.event.package_tier === pkg.tier;
                  return (
                    <div
                      key={pkg.tier}
                      className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase text-amber-400">
                          {pkg.name}
                        </p>
                        <p className="text-xl font-extrabold text-white">{pkg.priceLabel}</p>
                        <div className="space-y-1 pt-2 border-t border-neutral-800 text-xs text-neutral-300">
                          <p className="font-semibold text-white">{pkg.guestsLabel}</p>
                          <p>{pkg.shotsLabel}</p>
                          <p className="text-neutral-400">{pkg.durationLabel}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(creatingCheckoutTier)}
                        onClick={() => void handleStartQrisUpgrade(pkg.tier)}
                        className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg text-xs transition disabled:opacity-40"
                      >
                        {creatingCheckoutTier === pkg.tier
                          ? 'Membuat QRIS...'
                          : isCurrent
                          ? 'Perpanjang Paket Ini'
                          : 'Bayar via QRIS'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {lightboxIndex !== null && filteredPhotos[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm flex flex-col justify-between p-4 md:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full mx-auto flex items-center justify-between text-xs text-neutral-300"
          >
            <div>
              <span className="font-mono font-bold text-amber-400">
                Foto {lightboxIndex + 1} / {filteredPhotos.length}
              </span>
              <span className="mx-2 text-neutral-600">•</span>
              <span>
                {new Date(filteredPhotos[lightboxIndex].created_at).toLocaleString('id-ID')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg font-semibold"
            >
              Tutup (ESC)
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center my-4 min-h-0"
          >
            {lightboxIndex > 0 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex - 1)}
                aria-label="Foto Sebelumnya"
                className="absolute left-2 md:left-6 z-10 w-10 h-10 rounded-full bg-neutral-900/90 border border-neutral-700 hover:bg-neutral-800 text-white flex items-center justify-center text-lg"
              >
                ‹
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={filteredPhotos[lightboxIndex].originalUrl}
              alt="Foto Resolusi Penuh"
              className="max-h-[75vh] max-w-full object-contain rounded-lg shadow-2xl"
            />

            {lightboxIndex < filteredPhotos.length - 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex + 1)}
                aria-label="Foto Berikutnya"
                className="absolute right-2 md:right-6 z-10 w-10 h-10 rounded-full bg-neutral-900/90 border border-neutral-700 hover:bg-neutral-800 text-white flex items-center justify-center text-lg"
              >
                ›
              </button>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full mx-auto flex items-center justify-center gap-3 pb-2"
          >
            <a
              href={filteredPhotos[lightboxIndex].downloadUrl}
              download
              className="flex-1 text-center py-3 px-4 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-sm shadow-lg"
            >
              Unduh Kualitas Asli (Original HD)
            </a>

            <button
              type="button"
              disabled={updatingId === filteredPhotos[lightboxIndex].id}
              onClick={() => handleToggleHidePhoto(filteredPhotos[lightboxIndex])}
              className={`py-3 px-4 rounded-xl text-xs font-semibold border ${
                filteredPhotos[lightboxIndex].is_hidden
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'bg-neutral-900 text-red-400 border-neutral-800 hover:bg-neutral-800'
              }`}
            >
              {filteredPhotos[lightboxIndex].is_hidden ? 'Tampilkan' : 'Sembunyikan'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function HostGalleryDashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
          <p className="text-sm text-neutral-400">Memuat dashboard pengantin...</p>
        </main>
      }
    >
      <HostGalleryDashboardContent />
    </Suspense>
  );
}