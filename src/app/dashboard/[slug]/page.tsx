'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import JSZip from 'jszip';
import { useSession, signIn, signOut } from '@/lib/auth-client';
import {
  KUMA_PACKAGES,
  PackageTierId,
  calculateUpgradeDifference,
  getPackageById,
} from '@/lib/packages';

interface PhotoItem {
  id: string;
  r2_object_key: string;
  r2_preview_key: string | null;
  filter_used: string;
  preset: string;
  guest_name: string;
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
    event_category: string;
    reveal_mode: 'live' | 'locked' | 'scheduled';
    reveal_at: string | null;
    locked_preset: string | null;
    frame_theme: 'paper' | 'terracotta' | 'strip35';
    table_card_label: string;
    table_card_message: string;
    package_tier: string;
    max_guests: number;
    shots_per_guest: number;
    paid_amount: number;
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
  targetPrice: number;
  alreadyPaid: number;
  amount: number;
  qrImageUrl: string | null;
  expiryTime: string | null;
}

type GalleryFetchResult =
  | { ok: true; data: DashboardResponse }
  | { ok: false; error: string };

function formatRupiah(amount: number): string {
  if (amount <= 0) return 'Gratis';
  return 'Rp ' + amount.toLocaleString('id-ID');
}

function HostDashboardContent() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const { data: session, isPending: authLoading } = useSession();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submittingLogin, setSubmittingLogin] = useState<boolean>(false);

  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  // Navigasi 3 Tab kuma.
  const [activeTab, setActiveTab] = useState<'gallery' | 'settings' | 'tablecard'>('gallery');

  // Filter & Moderasi Galeri
  const [statusFilter, setStatusFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [togglingPhotoId, setTogglingPhotoId] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoItem | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState<boolean>(false);
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [copiedGuestUrl, setCopiedGuestUrl] = useState<boolean>(false);

  // Pengaturan Acara & Reveal (Tab 2)
  const [titleInput, setTitleInput] = useState<string>('');
  const [eventDateInput, setEventDateInput] = useState<string>('');
  const [eventCategoryInput, setEventCategoryInput] = useState<string>('wedding');
  const [galleryModeInput, setGalleryModeInput] = useState<'own_only' | 'all_photos'>('own_only');
  const [revealModeInput, setRevealModeInput] = useState<'live' | 'locked' | 'scheduled'>('live');
  const [revealAtInput, setRevealAtInput] = useState<string>('');
  const [lockedPresetInput, setLockedPresetInput] = useState<string>('');
  const [frameThemeInput, setFrameThemeInput] = useState<'paper' | 'terracotta' | 'strip35'>('paper');
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  // Kartu Meja QR A6 (Tab 3)
  const [tableLabelInput, setTableLabelInput] = useState<string>('MEJA TAMU');
  const [tableMessageInput, setTableMessageInput] = useState<string>(
    'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Kuma Vault.'
  );
  const [savingTableCard, setSavingTableCard] = useState<boolean>(false);
  const [tableCardSavedMsg, setTableCardSavedMsg] = useState<string | null>(null);

  // Modal Tambah Pax (Bayar Selisih 8 Jenjang)
  const [showUpgradeModal, setShowUpgradeModal] = useState<boolean>(false);
  const [selectedTargetTier, setSelectedTargetTier] = useState<PackageTierId>('pax_50');
  const [isCreatingQris, setIsCreatingQris] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [qrisSession, setQrisSession] = useState<QrisCheckoutSession | null>(null);



  const syncFormFromEvent = (ev: DashboardResponse['event']) => {
    setTitleInput(ev.title || '');
    setEventDateInput(ev.event_date || '');
    setEventCategoryInput(ev.event_category || 'wedding');
    setGalleryModeInput(ev.guest_gallery_mode || 'own_only');
    setRevealModeInput(ev.reveal_mode || 'live');
    setRevealAtInput(ev.reveal_at ? ev.reveal_at.slice(0, 16) : '');
    setLockedPresetInput(ev.locked_preset || '');
    setFrameThemeInput(ev.frame_theme || 'paper');
    setTableLabelInput(ev.table_card_label || 'MEJA TAMU');
    setTableMessageInput(
      ev.table_card_message ||
        'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Kuma Vault.'
    );
  };

  const fetchDashboard = useCallback(
    async (): Promise<GalleryFetchResult> => {
      if (!slug) return { ok: false, error: 'Slug acara tidak valid.' };

      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        cache: 'no-store',
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) {
          return {
            ok: false,
            error: 'Akun ini bukan pemilik acara tersebut. Login memakai email pembuat acara.',
          };
        }
        if (res.status === 404) {
          return { ok: false, error: 'Acara tidak ditemukan.' };
        }
        return { ok: false, error: data.error || 'Gagal memuat data dashboard.' };
      }

      return { ok: true, data };
    },
    [slug]
  );

  useEffect(() => {
    if (!session?.user || !slug) return;
    let active = true;

    const runLoad = async () => {
      setLoadingData(true);
      setAccessError(null);
      const result = await fetchDashboard();
      if (!active) return;

      if (result.ok) {
        setDashboardData(result.data);
        syncFormFromEvent(result.data.event);
        const nextPkg = KUMA_PACKAGES.find(
          (p) => p.maxGuests > (result.data.event.max_guests || 5)
        );
        if (nextPkg) {
          setSelectedTargetTier(nextPkg.id);
        }
      } else {
        setAccessError(result.error);
      }
      setLoadingData(false);
    };

    void runLoad();
    return () => {
      active = false;
    };
  }, [session?.user, slug, fetchDashboard]);

  const refreshDashboard = async () => {
    if (!session?.user) return;
    setLoadingData(true);
    const result = await fetchDashboard();
    if (result.ok) {
      setDashboardData(result.data);
      syncFormFromEvent(result.data.event);
      setAccessError(null);
    } else {
      setAccessError(result.error);
    }
    setLoadingData(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSubmittingLogin(true);

    try {
      const res = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });
      if (res?.error) {
        setLoginError('Email atau password tidak sesuai.');
      } else {
        router.refresh();
      }
    } catch {
      setLoginError('Terjadi gangguan jaringan saat login.');
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    setDashboardData(null);
    setAccessError(null);
    router.push('/login');
  };

  const handleToggleVaultLock = async () => {
    if (!session?.user || !slug || !dashboardData) return;
    const currentlyLocked = dashboardData.event.reveal_mode === 'locked';
    const nextMode = currentlyLocked ? 'live' : 'locked';

    setSavingSettings(true);
    try {
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ revealMode: nextMode }),
      });
      if (res.ok) {
        await refreshDashboard();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user || !slug) return;
    setSavingSettings(true);
    setSettingsSavedMsg(null);

    try {
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: titleInput,
          eventDate: eventDateInput,
          eventCategory: eventCategoryInput,
          guestGalleryMode: galleryModeInput,
          revealMode: revealModeInput,
          revealAt: revealAtInput ? new Date(revealAtInput).toISOString() : null,
          lockedPreset: lockedPresetInput || null,
          frameTheme: frameThemeInput,
        }),
      });

      if (res.ok) {
        await refreshDashboard();
        setSettingsSavedMsg('Pengaturan acara & Kuma Vault tersimpan.');
        window.setTimeout(() => setSettingsSavedMsg(null), 3000);
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveTableCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user || !slug) return;
    setSavingTableCard(true);
    setTableCardSavedMsg(null);

    try {
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tableCardLabel: tableLabelInput,
          tableCardMessage: tableMessageInput,
        }),
      });

      if (res.ok) {
        await refreshDashboard();
        setTableCardSavedMsg('Teks kartu meja tersimpan.');
        window.setTimeout(() => setTableCardSavedMsg(null), 3000);
      }
    } finally {
      setSavingTableCard(false);
    }
  };

  const [savingCover, setSavingCover] = useState(false);

  const handleUploadCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !slug) return;
    setSavingCover(true);
    try {
      const dataUrl = await compressCoverImageFile(file);
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverPhotoUrl: dataUrl }),
      });
      if (res.ok) {
        await refreshDashboard();
        setSettingsSavedMsg('Foto cover prewedding berhasil dipasang di lobby tamu!');
        window.setTimeout(() => setSettingsSavedMsg(null), 3500);
      }
    } finally {
      setSavingCover(false);
    }
  };

  const handleSetPhotoAsCover = async (photoId: string | null) => {
    if (!slug) return;
    setSavingCover(true);
    try {
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          photoId ? { coverPhotoId: photoId } : { coverPhotoUrl: null }
        ),
      });
      if (res.ok) {
        await refreshDashboard();
        setSettingsSavedMsg(
          photoId
            ? 'Foto terpilih berhasil dijadikan cover lobby tamu!'
            : 'Cover foto acara dihapus.'
        );
        window.setTimeout(() => setSettingsSavedMsg(null), 3000);
      }
    } finally {
      setSavingCover(false);
    }
  };

  const handleTogglePhotoHidden = async (photo: PhotoItem) => {
    if (!session?.user || !slug) return;
    setTogglingPhotoId(photo.id);
    try {
      const res = await fetch(`/api/dashboard/events/${slug}/photos`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          photoId: photo.id,
          isHidden: !photo.is_hidden,
        }),
      });

      if (res.ok) {
        setDashboardData((prev) => {
          if (!prev) return prev;
          const updatedPhotos = prev.photos.map((p) =>
            p.id === photo.id ? { ...p, is_hidden: !photo.is_hidden } : p
          );
          return {
            ...prev,
            stats: {
              ...prev.stats,
              hiddenPhotos: updatedPhotos.filter((p) => p.is_hidden).length,
            },
            photos: updatedPhotos,
          };
        });
      }
    } finally {
      setTogglingPhotoId(null);
    }
  };

  const handleDownloadAllZip = async () => {
    if (!dashboardData || isDownloadingZip) return;
    const targets = dashboardData.photos.filter((p) => !p.is_hidden);
    if (targets.length === 0) {
      alert('Tidak ada foto tampil untuk diunduh.');
      return;
    }

    setIsDownloadingZip(true);
    setZipProgress(`Menyiapkan 0/${targets.length} foto...`);

    try {
      const zip = new JSZip();
      let successCount = 0;

      for (let i = 0; i < targets.length; i++) {
        const p = targets[i];
        setZipProgress(`Mengunduh ${i + 1}/${targets.length}...`);
        try {
          const response = await fetch(p.downloadUrl);
          if (!response.ok) continue;
          const blob = await response.blob();
          const num = String(i + 1).padStart(3, '0');
          const safeGuest = (p.guest_name || 'tamu')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');
          zip.file(`kuma-${slug}-${num}-${safeGuest}.jpg`, blob);
          successCount++;
        } catch {
          // Lewati foto yang gagal diunduh agar proses tetap jalan
        }
      }

      if (successCount === 0) {
        alert('Gagal mengunduh file foto dari penyimpanan.');
        return;
      }

      setZipProgress('Mengemas file .ZIP...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kuma-${slug}-HD.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsDownloadingZip(false);
      setZipProgress(null);
    }
  };

  const handleStartQrisUpgrade = async () => {
    if (!session?.user || !slug) return;
    setIsCreatingQris(true);
    setCheckoutError(null);

    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          slug,
          packageTier: selectedTargetTier,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setCheckoutError(data.error || 'Gagal membuat kode pembayaran QRIS.');
        return;
      }

      setQrisSession({
        orderId: data.orderId,
        packageName: data.packageName,
        targetPrice: data.targetPrice,
        alreadyPaid: data.alreadyPaid || 0,
        amount: data.amount,
        qrImageUrl: data.qrImageUrl || null,
        expiryTime: data.expiryTime || null,
      });
    } catch {
      setCheckoutError('Terjadi gangguan jaringan saat menghubungi server pembayaran.');
    } finally {
      setIsCreatingQris(false);
    }
  };

  const handleCopyGuestUrl = () => {
    if (!slug) return;
    const fullUrl = `${window.location.origin}/e/${slug}`;
    void navigator.clipboard.writeText(fullUrl);
    setCopiedGuestUrl(true);
    window.setTimeout(() => setCopiedGuestUrl(false), 2500);
  };

  if (authLoading) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center">
        <p className="text-xs font-mono text-[#57534E]">Memeriksa sesi host...</p>
      </main>
    );
  }

  // Arahkan ke halaman login Better Auth jika belum ada sesi aktif
  if (!session) {
    if (typeof window !== 'undefined') {
      router.replace(`/login?next=/dashboard/${slug || ''}`);
    }
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center">
        <p className="text-xs font-mono text-[#57534E]">Mengalihkan ke halaman masuk...</p>
      </main>
    );
  }

  if (false) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 space-y-4 shadow-xl"
        >
          <div>
            <span className="font-bold text-xl">
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
            <h1 className="font-serif text-3xl mt-1">Dashboard Host</h1>
            <p className="text-xs text-[#57534E] mt-1 font-mono truncate">
              Acara: /{slug}
            </p>
          </div>

          {loginError && (
            <p className="text-xs text-[#B83A2D] bg-[#B83A2D]/10 border border-[#B83A2D]/30 p-3 rounded-xl">
              {loginError}
            </p>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#1C1B19]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#DFD9CE] focus:border-[#B83A2D] rounded-xl text-sm outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#1C1B19]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#DFD9CE] focus:border-[#B83A2D] rounded-xl text-sm outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submittingLogin}
            className="w-full py-3 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-sm transition disabled:opacity-50"
          >
            {submittingLogin ? 'Masuk...' : 'Masuk Dashboard'}
          </button>
        </form>
      </main>
    );
  }

  if (accessError) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 text-center space-y-4">
          <h1 className="font-serif text-3xl text-[#B83A2D]">Akses Terbatas</h1>
          <p className="text-xs text-[#57534E] leading-relaxed">{accessError}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="px-5 py-2.5 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-xs font-semibold"
          >
            Ganti Akun / Login Ulang
          </button>
        </div>
      </main>
    );
  }

  const ev = dashboardData?.event;
  const stats = dashboardData?.stats || { activeGuests: 0, totalPhotos: 0, hiddenPhotos: 0 };
  const photos = dashboardData?.photos || [];
  const currentPkg = getPackageById(ev?.package_tier || 'trial_5');
  const isVaultLockedNow = ev?.reveal_mode === 'locked';

  const filteredPhotos = photos.filter((p) => {
    if (statusFilter === 'visible' && p.is_hidden) return false;
    if (statusFilter === 'hidden' && !p.is_hidden) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchGuest = (p.guest_name || '').toLowerCase().includes(q);
      const matchPreset = (p.preset || p.filter_used || '').toLowerCase().includes(q);
      if (!matchGuest && !matchPreset) return false;
    }
    return true;
  });

  const diffPreview = calculateUpgradeDifference(
    ev?.paid_amount || 0,
    selectedTargetTier
  );

  const guestLinkDisplay =
    typeof window !== 'undefined' ? `${window.location.origin}/e/${slug}` : `/e/${slug}`;
  const qrImageSrc = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
    guestLinkDisplay
  )}`;

  return (
    <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] pb-16">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur border-b border-[#DFD9CE]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="font-bold text-xl shrink-0">
              kuma<span className="text-[#B83A2D]">.</span>
            </Link>
            <span className="text-[#DFD9CE]">/</span>
            <h1 className="font-serif text-xl sm:text-2xl truncate">
              {ev?.title || slug}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(session.user as { role?: string }).role === 'admin' && (
              <Link
                href="/kuma-ops-94x7"
                className="px-3.5 py-2 rounded-full bg-[#1C1B19] hover:bg-[#A03E2D] text-[#F7F4EF] font-semibold text-xs transition shadow-sm"
              >
                Founder HQ →
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setCheckoutError(null);
                setQrisSession(null);
                setShowUpgradeModal(true);
              }}
              className="px-3.5 py-2 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs transition shadow-sm"
            >
              + Tambah Pax
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 rounded-full bg-[#EFECE6] border border-[#DFD9CE] hover:border-[#1C1B19] text-xs font-medium transition"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 md:px-8 pt-6 space-y-6">
        {/* Bar Tautan Kamera Tamu */}
        <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase text-[#57534E]">
              Tautan Kamera Tamu • Paket {currentPkg.name}
            </p>
            <p className="font-mono text-xs sm:text-sm font-semibold text-[#1C1B19] truncate mt-0.5">
              {guestLinkDisplay}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyGuestUrl}
              className="px-4 py-2 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition"
            >
              {copiedGuestUrl ? 'Tersalin!' : 'Salin Link'}
            </button>
            <Link
              href={`/e/${slug}`}
              target="_blank"
              className="px-4 py-2 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] hover:border-[#B83A2D] text-xs font-semibold transition"
            >
              Buka Kamera ↗
            </Link>
          </div>
        </div>

        {/* 4 Kartu KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
            <p className="text-[11px] font-mono text-[#57534E]">TAMU AKTIF</p>
            <p className="font-serif text-3xl mt-1">
              {stats.activeGuests}{' '}
              <span className="font-sans text-sm text-[#57534E]">
                / {(ev?.max_guests || 5) >= 999999 ? '∞' : ev?.max_guests || 5}
              </span>
            </p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
            <p className="text-[11px] font-mono text-[#57534E]">TOTAL FOTO HD</p>
            <p className="font-serif text-3xl mt-1">{stats.totalPhotos}</p>
            <p className="text-[11px] text-[#57534E]">{stats.hiddenPhotos} disembunyikan</p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 flex flex-col justify-between">
            <p className="text-[11px] font-mono text-[#57534E]">KUMA VAULT</p>
            <div className="flex items-center justify-between gap-2 mt-2">
              <span
                className={`text-xs font-semibold ${
                  isVaultLockedNow ? 'text-[#B83A2D]' : 'text-[#6E7A67]'
                }`}
              >
                {isVaultLockedNow ? 'Terkunci' : 'Terbuka'}
              </span>
              <button
                type="button"
                onClick={handleToggleVaultLock}
                disabled={savingSettings}
                className="px-3 py-1 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-[11px] font-semibold hover:bg-[#B83A2D] transition"
              >
                {isVaultLockedNow ? 'Buka Vault' : 'Kunci'}
              </button>
            </div>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 flex flex-col justify-between">
            <p className="text-[11px] font-mono text-[#57534E]">ARSIP UNDUH</p>
            <button
              type="button"
              onClick={handleDownloadAllZip}
              disabled={isDownloadingZip || photos.length === 0}
              className="mt-2 w-full py-2 px-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition disabled:opacity-40 truncate"
            >
              {zipProgress || 'Unduh Semua (.ZIP)'}
            </button>
          </div>
        </div>

        {/* 3 Tab Navigasi */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#DFD9CE] pb-3">
          {[
            { id: 'gallery', label: '1. Galeri & Moderasi' },
            { id: 'settings', label: '2. Pengaturan Acara & Reveal' },
            { id: 'tablecard', label: '3. Kartu Meja QR A6' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
                activeTab === t.id
                  ? 'bg-[#1C1B19] text-[#F7F4EF]'
                  : 'bg-[#EFECE6] text-[#57534E] hover:text-[#1C1B19]'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={refreshDashboard}
            className="ml-auto px-3 py-1.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-xs font-medium hover:border-[#1C1B19]"
          >
            {loadingData ? 'Memuat...' : 'Refresh Data'}
          </button>
        </div>

        {/* TAB 1: GALERI & MODERASI */}
        {activeTab === 'gallery' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'all', label: `Semua (${photos.length})` },
                  {
                    id: 'visible',
                    label: `Tampil (${photos.filter((p) => !p.is_hidden).length})`,
                  },
                  { id: 'hidden', label: `Disembunyikan (${stats.hiddenPhotos})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id as typeof statusFilter)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                      statusFilter === f.id
                        ? 'bg-[#B83A2D] text-[#F7F4EF]'
                        : 'bg-[#EFECE6] text-[#57534E]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Cari nama tamu atau preset..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-4 py-2 rounded-full bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none w-full sm:w-64"
              />
            </div>

            {filteredPhotos.length === 0 ? (
              <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-10 text-center space-y-1">
                <p className="font-serif text-2xl">Belum ada foto yang cocok</p>
                <p className="text-xs text-[#57534E]">
                  Bagikan link kamera tamu atau ubah filter pencarian.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className={`bg-[#EFECE6] border rounded-2xl overflow-hidden flex flex-col ${
                      photo.is_hidden
                        ? 'border-[#B83A2D]/40 opacity-75'
                        : 'border-[#DFD9CE]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxPhoto(photo)}
                      className="aspect-[3/4] bg-[#1C1B19] relative group text-left w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.previewUrl}
                        alt={`Foto oleh ${photo.guest_name}`}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition"
                      />
                      {photo.is_hidden && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#B83A2D] text-[#F7F4EF] text-[10px] font-bold">
                          Tersembunyi
                        </span>
                      )}
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-[#F7F4EF] text-[10px]">
                        {photo.guest_name}
                      </span>
                    </button>

                    <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleTogglePhotoHidden(photo)}
                        disabled={togglingPhotoId === photo.id}
                        className="flex-1 py-1.5 px-2.5 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] hover:border-[#1C1B19] font-semibold text-[11px] transition"
                      >
                        {photo.is_hidden ? 'Tampilkan' : 'Sembunyikan'}
                      </button>
                      <button
                        type="button"
                        disabled={savingCover}
                        onClick={() => handleSetPhotoAsCover(photo.id)}
                        title="Jadikan Cover Lobby Tamu"
                        className="py-1.5 px-2.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] hover:border-[#B83A2D] text-[#1C1B19] font-semibold text-[11px] transition cursor-pointer"
                      >
                        Cover
                      </button>
                      <a
                        href={photo.downloadUrl}
                        download
                        className="py-1.5 px-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] font-semibold text-[11px] transition"
                      >
                        HD
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PENGATURAN ACARA & REVEAL */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-2xl bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-serif text-3xl">Pengaturan Acara & Kuma Vault</h2>
              <p className="text-xs text-[#57534E] mt-1">
                Atur jadwal buka album tamu, privasi galeri, serta penguncian filter.
              </p>
            </div>

            {settingsSavedMsg && (
              <p className="text-xs text-[#6E7A67] bg-[#6E7A67]/15 border border-[#6E7A67]/30 p-3 rounded-xl font-semibold">
                {settingsSavedMsg}
              </p>
            )}

            {/* Foto Cover Lobby Acara (Prewedding / Poster) */}
            <div className="rounded-2xl bg-[#F7F4EF] border border-[#DFD9CE] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="text-xs font-bold text-[#1C1B19]">
                    Foto Cover Lobby Tamu (Prewedding)
                  </label>
                  <p className="text-[11px] text-[#57534E]">
                    Muncul full-bleed di halaman pertama saat tamu memindai QR Code.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="px-3.5 py-2 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-[11px] font-semibold transition cursor-pointer">
                    {savingCover ? 'Mengunggah...' : 'Pilih Foto Cover'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={savingCover}
                      onChange={handleUploadCoverFile}
                      className="hidden"
                    />
                  </label>
                  {(ev as { cover_photo_url?: string | null })?.cover_photo_url && (
                    <button
                      type="button"
                      disabled={savingCover}
                      onClick={() => handleSetPhotoAsCover(null)}
                      className="px-3 py-2 rounded-full bg-red-50 text-red-700 hover:bg-red-600 hover:text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              {(ev as { cover_photo_url?: string | null })?.cover_photo_url && (
                <div className="relative h-44 w-full rounded-xl overflow-hidden border border-[#DFD9CE] bg-[#1C1B19]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={(ev as { cover_photo_url?: string | null }).cover_photo_url || ''}
                    alt="Pratinjau Cover Acara"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-3.5">
                    <div>
                      <p className="font-serif text-lg font-bold text-white leading-tight">
                        {titleInput || ev?.title}
                      </p>
                      <p className="font-mono text-[10px] text-white/75">
                        Pratinjau Tampilan Lobby Tamu (/e/{slug})
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Judul Acara</label>
                <input
                  type="text"
                  required
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Tanggal Acara</label>
                <input
                  type="date"
                  required
                  value={eventDateInput}
                  onChange={(e) => setEventDateInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Kategori Acara</label>
                <select
                  value={eventCategoryInput}
                  onChange={(e) => setEventCategoryInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                >
                  <option value="wedding">Pernikahan & Resepsi</option>
                  <option value="engagement">Lamaran & Sangjit</option>
                  <option value="birthday">Ulang Tahun & Sweet 17</option>
                  <option value="corporate">Gathering & Launching</option>
                  <option value="family">Syukuran & Reuni</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Privasi Galeri Tamu</label>
                <select
                  value={galleryModeInput}
                  onChange={(e) =>
                    setGalleryModeInput(e.target.value as 'own_only' | 'all_photos')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                >
                  <option value="own_only">Own Only (Hanya foto sendiri)</option>
                  <option value="all_photos">All Photos (Galeri bersama semua tamu)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Mode Reveal Kuma Vault</label>
                <select
                  value={revealModeInput}
                  onChange={(e) =>
                    setRevealModeInput(e.target.value as 'live' | 'locked' | 'scheduled')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                >
                  <option value="live">Langsung Tampil (Live)</option>
                  <option value="scheduled">Terjadwal (Buka Serentak)</option>
                  <option value="locked">Terkunci Manual</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">
                  Waktu Buka Terjadwal (Opsional)
                </label>
                <input
                  type="datetime-local"
                  value={revealAtInput}
                  onChange={(e) => setRevealAtInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Kunci Preset Film Utama</label>
                <select
                  value={lockedPresetInput}
                  onChange={(e) => setLockedPresetInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                >
                  <option value="">Bebas Pilih (4 Preset Aktif)</option>
                  <option value="ginger">Kunci: Kuma Ginger 400</option>
                  <option value="salatiga">Kunci: Salatiga 200</option>
                  <option value="kopeng">Kunci: Kopeng Mono</option>
                  <option value="digicam">Kunci: Digicam 04</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Tema Bingkai Foto</label>
                <select
                  value={frameThemeInput}
                  onChange={(e) =>
                    setFrameThemeInput(
                      e.target.value as 'paper' | 'terracotta' | 'strip35'
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                >
                  <option value="paper">Klasik Paper (#F7F4EF)</option>
                  <option value="terracotta">Terakota Hangat</option>
                  <option value="strip35">35mm Film Strip</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs transition"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </form>
        )}

        {/* TAB 3: KARTU MEJA QR A6 */}
        {activeTab === 'tablecard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveTableCard}
              className="lg:col-span-6 bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-serif text-3xl">Kartu Meja QR (Ukuran A6)</h2>
              <p className="text-xs text-[#57534E]">
                Sesuaikan teks pada kartu meja sebelum dicetak dan diletakkan di meja tamu.
              </p>

              {tableCardSavedMsg && (
                <p className="text-xs text-[#6E7A67] bg-[#6E7A67]/15 p-3 rounded-xl font-semibold">
                  {tableCardSavedMsg}
                </p>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold">Label Meja</label>
                <input
                  type="text"
                  value={tableLabelInput}
                  onChange={(e) => setTableLabelInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Pesan Sambutan Tamu</label>
                <textarea
                  rows={3}
                  value={tableMessageInput}
                  onChange={(e) => setTableMessageInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={savingTableCard}
                  className="px-5 py-2.5 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition"
                >
                  {savingTableCard ? 'Menyimpan...' : 'Simpan Teks Kartu'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] text-xs font-semibold transition"
                >
                  Cetak Kartu (Print)
                </button>
              </div>
            </form>

            {/* Pratinjau Kartu A6 */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="w-[300px] aspect-[105/148] bg-[#F7F4EF] border-2 border-[#1C1B19] rounded-2xl p-6 flex flex-col justify-between text-center shadow-xl">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] tracking-widest uppercase px-2.5 py-1 rounded-full bg-[#EFECE6] text-[#B83A2D] font-semibold">
                    {tableLabelInput || 'MEJA TAMU'}
                  </span>
                  <h3 className="font-serif text-2xl pt-2 text-[#1C1B19]">
                    {ev?.title || slug}
                  </h3>
                </div>

                <div className="my-auto flex flex-col items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrImageSrc}
                    alt="QR Code Kamera Tamu"
                    className="w-36 h-36 rounded-xl border border-[#DFD9CE] bg-white p-1.5"
                  />
                  <span className="font-mono text-[10px] text-[#57534E]">
                    /e/{slug}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] text-[#57534E] leading-snug">
                    {tableMessageInput}
                  </p>
                  <p className="font-bold text-sm pt-1">
                    kuma<span className="text-[#B83A2D]">.</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Foto HD */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-[#1C1B19]/95 flex flex-col justify-between p-4 text-[#F7F4EF]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full mx-auto flex items-center justify-between text-xs"
          >
            <span className="font-mono">
              Oleh: <strong>{lightboxPhoto.guest_name}</strong> • Preset:{' '}
              {lightboxPhoto.preset}
            </span>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="px-3.5 py-1.5 rounded-full bg-[#2B2926] font-semibold"
            >
              Tutup
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex-1 flex items-center justify-center my-3 min-h-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto.originalUrl}
              alt="Foto Resolusi Penuh"
              className="max-h-[75vh] max-w-full object-contain rounded-xl"
            />
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-xs w-full mx-auto pb-2"
          >
            <a
              href={lightboxPhoto.downloadUrl}
              download
              className="block w-full text-center py-3 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs"
            >
              Unduh Foto Original HD
            </a>
          </div>
        </div>
      )}

      {/* Modal Tambah Pax (Bayar Selisih 8 Jenjang Midtrans QRIS) */}
      {showUpgradeModal && (
        <div
          onClick={() => setShowUpgradeModal(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#F7F4EF] text-[#1C1B19] border border-[#DFD9CE] rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#B83A2D] font-bold">
                  BAYAR SELISIH • MIDTRANS QRIS
                </span>
                <h2 className="font-serif text-3xl mt-0.5">Tambah Kapasitas Tamu</h2>
                <p className="text-xs text-[#57534E]">
                  Paket aktif: <strong>{currentPkg.name}</strong> (Terbayar:{' '}
                  {formatRupiah(ev?.paid_amount || 0)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="px-2.5 py-1 rounded-full bg-[#EFECE6] text-xs font-semibold"
              >
                ✕
              </button>
            </div>

            {qrisSession ? (
              <div className="space-y-4 text-center">
                <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 space-y-2">
                  <p className="font-mono text-[11px] text-[#57534E]">
                    Order ID: {qrisSession.orderId}
                  </p>
                  <p className="font-serif text-3xl text-[#1C1B19]">
                    {formatRupiah(qrisSession.amount)}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Upgrade ke <strong>{qrisSession.packageName}</strong>
                  </p>
                </div>

                {qrisSession.qrImageUrl ? (
                  <div className="flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrisSession.qrImageUrl}
                      alt="Kode QRIS Midtrans"
                      className="w-52 h-52 rounded-2xl border border-[#DFD9CE] bg-white p-2"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[#57534E] bg-[#EFECE6] p-3 rounded-xl">
                    Kode QRIS telah dibuat. Selesaikan pembayaran di aplikasi e-wallet/m-banking
                    lalu klik Refresh Data.
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setQrisSession(null)}
                    className="flex-1 py-2.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-xs font-semibold"
                  >
                    Ubah Paket
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUpgradeModal(false);
                      void refreshDashboard();
                    }}
                    className="flex-1 py-2.5 rounded-full bg-[#6E7A67] text-[#F7F4EF] text-xs font-semibold"
                  >
                    Selesai & Cek Kuota
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {checkoutError && (
                  <p className="text-xs text-[#B83A2D] bg-[#B83A2D]/10 border border-[#B83A2D]/30 p-3 rounded-xl">
                    {checkoutError}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Pilih Kapasitas Tujuan</label>
                  <select
                    value={selectedTargetTier}
                    onChange={(e) =>
                      setSelectedTargetTier(e.target.value as PackageTierId)
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] text-xs font-medium outline-none"
                  >
                    {KUMA_PACKAGES.filter((p) => p.price > 0).map((pkg) => {
                      const disabled = pkg.maxGuests <= (ev?.max_guests || 5);
                      return (
                        <option key={pkg.id} value={pkg.id} disabled={disabled}>
                          {pkg.name} — {formatRupiah(pkg.price)} (24 EXP/tamu)
                          {disabled ? ' [Sudah tercapai]' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Kalkulator Selisih */}
                <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between text-[#57534E]">
                    <span>Harga paket tujuan:</span>
                    <span className="font-mono">
                      {formatRupiah(diffPreview.targetPackage.price)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Sudah dibayar sebelumnya:</span>
                    <span className="font-mono text-[#6E7A67]">
                      - {formatRupiah(diffPreview.alreadyPaid)}
                    </span>
                  </div>
                  <div className="border-t border-[#DFD9CE] pt-2 flex justify-between items-center">
                    <span className="font-semibold text-[#1C1B19]">
                      Selisih yang dibayar:
                    </span>
                    <span className="font-serif text-2xl text-[#B83A2D]">
                      {formatRupiah(diffPreview.amountToPay)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStartQrisUpgrade}
                  disabled={isCreatingQris || diffPreview.amountToPay <= 0}
                  className="w-full py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs transition disabled:opacity-40"
                >
                  {isCreatingQris
                    ? 'Membuat Kode QRIS...'
                    : `Bayar Selisih ${formatRupiah(diffPreview.amountToPay)} via QRIS`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

async function compressCoverImageFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.84);
}

export default function HostDashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center">
          <p className="text-xs font-mono text-[#57534E]">Memuat dashboard...</p>
        </main>
      }
    >
      <HostDashboardContent />
    </Suspense>
  );
}