'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useParams } from 'next/navigation';
import DisposableCamera, {
  KUMA_PRESETS,
  KumaFrameTheme,
  KumaPresetId,
} from '@/components/DisposableCamera';
import { addPhotoToQueue, getAllQueuedPhotos } from '@/lib/offlineQueue';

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
  maxGuests: number;
  expiresAt: string | null;
  totalMoments: number;
  activeGuests: number;
  coverPhotoUrl: string | null;
  albumAccessMode?: 'scheduled' | 'force_open' | 'force_closed';
  albumStatus?: 'open' | 'scheduled' | 'closed' | 'expired';
  albumStatusLabel?: string;
  isCameraOpen?: boolean;
  cameraOpensAt?: string | null;
  cameraClosesAt?: string | null;
  allowLikes?: boolean;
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
  likesCount?: number;
  likedByMe?: boolean;
  previewUrl: string;
  originalUrl: string;
  downloadUrl: string;
}

function formatScheduleWIB(iso?: string | null): string {
  if (!iso) return 'menunggu host membuka Galeri Kuma';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'sesuai jadwal host';
  return (
    d.toLocaleString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'
  );
}

function formatRemainingCountdown(expiresAt?: string | null): string {
  if (!expiresAt) return '29h 59m';
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'Selesai';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days >= 1) return `${days}h ${hours}j`;
  return `${hours}j ${minutes}m`;
}

async function processGalleryFileToBlob(
  file: File,
  presetId: KumaPresetId
): Promise<{ originalBlob: Blob; previewBlob: Blob }> {
  const bitmap = await createImageBitmap(file);
  const maxOrig = 2048;
  const scaleOrig = Math.min(1, maxOrig / Math.max(bitmap.width, bitmap.height));
  const origW = Math.round(bitmap.width * scaleOrig);
  const origH = Math.round(bitmap.height * scaleOrig);

  const canvas = document.createElement('canvas');
  canvas.width = origW;
  canvas.height = origH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung');

  const preset = KUMA_PRESETS[presetId] || KUMA_PRESETS.ginger;
  ctx.filter = preset.canvasFilter;
  ctx.drawImage(bitmap, 0, 0, origW, origH);

  const originalBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal membuat file foto'))),
      'image/jpeg',
      0.9
    );
  });

  const maxPrev = 720;
  const scalePrev = Math.min(1, maxPrev / Math.max(bitmap.width, bitmap.height));
  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = Math.round(bitmap.width * scalePrev);
  prevCanvas.height = Math.round(bitmap.height * scalePrev);
  const pCtx = prevCanvas.getContext('2d');
  if (pCtx) {
    pCtx.filter = preset.canvasFilter;
    pCtx.drawImage(bitmap, 0, 0, prevCanvas.width, prevCanvas.height);
  }

  const previewBlob = await new Promise<Blob>((resolve) => {
    prevCanvas.toBlob((b) => resolve(b || originalBlob), 'image/jpeg', 0.8);
  });

  bitmap.close();
  return { originalBlob, previewBlob };
}

async function buildStoryCardFile(
  photoUrl: string,
  eventTitle: string,
  photographer: string
): Promise<File | null> {
  try {
    const res = await fetch(photoUrl);
    const blob = await res.blob();
    const bitmap = await createImageBitmap(blob);

    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#1C1B19';
    ctx.fillRect(0, 0, W, H);

    const cardX = 84;
    const cardY = 230;
    const cardW = W - 168;
    const cardH = 1360;
    ctx.fillStyle = '#F7F4EF';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 36);
    ctx.fill();

    const pad = 44;
    const imgBoxX = cardX + pad;
    const imgBoxY = cardY + pad;
    const imgBoxW = cardW - pad * 2;
    const imgBoxH = 1120;

    const scale = Math.max(imgBoxW / bitmap.width, imgBoxH / bitmap.height);
    const drawW = bitmap.width * scale;
    const drawH = bitmap.height * scale;
    const offsetX = imgBoxX + (imgBoxW - drawW) / 2;
    const offsetY = imgBoxY + (imgBoxH - drawH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 20);
    ctx.clip();
    ctx.drawImage(bitmap, offsetX, offsetY, drawW, drawH);
    ctx.restore();

    ctx.fillStyle = '#1C1B19';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(eventTitle.slice(0, 34), imgBoxX, cardY + cardH - 102);

    ctx.fillStyle = '#78716C';
    ctx.font = '500 26px monospace';
    ctx.fillText(`Captured by ${photographer}`, imgBoxX, cardY + cardH - 54);

    ctx.fillStyle = '#AD5D4E';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('kuma.', cardX + cardW - pad, cardY + cardH - 54);

    bitmap.close();

    const outBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    );
    if (!outBlob) return null;
    return new File([outBlob], `kuma-story-${Date.now()}.jpg`, { type: 'image/jpeg' });
  } catch {
    return null;
  }
}

function GuestEventContent() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [status, setStatus] = useState<'loading' | 'in_app_browser' | 'error' | 'ready'>(
    'loading'
  );
  const [errorCode, setErrorCode] = useState<string>('DEFAULT');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [sessionData, setSessionData] = useState<EventSessionData | null>(null);

  const [guestName, setGuestName] = useState<string>('');
  const [nameInput, setNameInput] = useState<string>('');
  const [hasEnteredCamera, setHasEnteredCamera] = useState<boolean>(false);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [qrModalDataUrl, setQrModalDataUrl] = useState<string>('');
  const [qrModalError, setQrModalError] = useState<boolean>(false);
  const [uploadingFromGallery, setUploadingFromGallery] = useState<boolean>(false);
  const [lobbyToast, setLobbyToast] = useState<string | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'camera' | 'vault'>('camera');
  const [effectiveRemainingShots, setEffectiveRemainingShots] = useState<number>(24);
  const [liveMomentsCount, setLiveMomentsCount] = useState<number>(0);

  const [galleryMode, setGalleryMode] = useState<'own_only' | 'all_photos'>('own_only');
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(false);
  const [revealAt, setRevealAt] = useState<string | null>(null);
  const [frameTheme, setFrameTheme] = useState<KumaFrameTheme>('paper');
  const [vaultFilter, setVaultFilter] = useState<'all' | 'mine'>('all');
  const [galleryPhotos, setGalleryPhotos] = useState<GuestPhotoItem[]>([]);
  const [myLockedCount, setMyLockedCount] = useState<number>(0);
  const [loadingGallery, setLoadingGallery] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [likingPhotoId, setLikingPhotoId] = useState<string | null>(null);
  const [sharingStory, setSharingStory] = useState<boolean>(false);
  const touchStartX = useRef<number | null>(null);

  const showNotice = (msg: string) => {
    setLobbyToast(msg);
    setTimeout(() => setLobbyToast(null), 3500);
  };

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
          const apiMsg = (data as { message?: unknown }).message;
          setErrorMessage(typeof apiMsg === 'string' ? apiMsg : '');
          setStatus('error');
          return;
        }

        const pendingLocal = await getAllQueuedPhotos(slug).catch(() => []);
        if (!active) return;

        setSessionData(data);
        if (data.guestName) {
          setGuestName(data.guestName);
          setNameInput(data.guestName);
        }

        const meta = data.eventMeta;
        setGalleryMode(meta?.guestGalleryMode || data.guest_gallery_mode || 'own_only');
        setIsVaultLocked(Boolean(meta?.isVaultLocked));
        setRevealAt(meta?.revealAt || null);
        setFrameTheme(meta?.frameTheme || 'paper');
        setLiveMomentsCount(meta?.totalMoments || 0);
        setEffectiveRemainingShots(Math.max(0, data.remaining_shots - pendingLocal.length));
        if (meta?.isCameraOpen === false) {
          setActiveTab('vault');
        }
        setStatus('ready');
      } catch {
        if (active) {
          setErrorCode('DEFAULT');
          setErrorMessage('');
          setStatus('error');
        }
      }
    };

    void initGuestSession();
    return () => {
      active = false;
    };
  }, [slug, getToken]);

  useEffect(() => {
    if (!showQrModal || !slug || typeof window === 'undefined') return;
    let cancelled = false;
    setQrModalError(false);
    const shareUrl = `${window.location.origin}/e/${slug}`;
    QRCode.toDataURL(shareUrl, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1C1B19', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrModalDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrModalError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [showQrModal, slug]);

  const ensureGuestNameRegistered = async (): Promise<string> => {
    const clean = (nameInput.trim() || guestName.trim() || 'Tamu Spesial').slice(0, 35);
    if (slug) {
      localStorage.setItem(`kuma_guest_name_${slug}`, clean);
      setGuestName(clean);
      setNameInput(clean);
      await fetch(`/api/events/${slug}/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken: getToken(),
          guestName: clean,
        }),
      }).catch(() => {});
    }
    return clean;
  };

  const handleOpenCameraFromLobby = async () => {
    await ensureGuestNameRegistered();
    if (sessionData?.eventMeta?.isCameraOpen === false) {
      setActiveTab('vault');
      setHasEnteredCamera(true);
      void loadGuestVault();
      return;
    }
    setActiveTab('camera');
    setHasEnteredCamera(true);
  };

  const handleTogglePhotoLike = async (photo: GuestPhotoItem) => {
    if (!slug || !photo?.id) return;
    if (sessionData?.eventMeta?.allowLikes === false) {
      showNotice('Fitur suka foto sedang dinonaktifkan oleh penyelenggara.');
      return;
    }
    const token = getToken();
    if (!token) {
      showNotice('Sesi tamu belum aktif. Muat ulang halaman.');
      return;
    }
    if (likingPhotoId === photo.id) return;

    const prevLiked = Boolean(photo.likedByMe);
    const prevCount = photo.likesCount ?? 0;
    const optimisticLiked = !prevLiked;
    const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));

    const applyLikeState = (targetId: string, liked: boolean, likesCount: number) => {

      setGalleryPhotos((prev) =>
        prev.map((item) =>
          item.id === targetId ? { ...item, likedByMe: liked, likesCount } : item
        )
      );
    };

    setLikingPhotoId(photo.id);
    applyLikeState(photo.id, optimisticLiked, optimisticCount);

    try {
      const res = await fetch(
        `/api/events/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photo.id)}/like`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionToken: token }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        applyLikeState(photo.id, prevLiked, prevCount);
        showNotice(data?.message || 'Gagal memperbarui status suka foto.');
        return;
      }
      applyLikeState(photo.id, Boolean(data.liked), Number(data.likesCount ?? 0));
    } catch {
      applyLikeState(photo.id, prevLiked, prevCount);
      showNotice('Koneksi bermasalah saat menyukai foto.');
    } finally {
      setLikingPhotoId((cur) => (cur === photo.id ? null : cur));
    }
  };
  const handleOpenVaultFromLobby = async () => {
    await ensureGuestNameRegistered();
    setActiveTab('vault');
    setHasEnteredCamera(true);
    void loadGuestVault();
  };

  const handlePickGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !slug || !sessionData) return;

    if (sessionData.eventMeta?.isCameraOpen === false) {
      showNotice('Masa memotret acara ini sudah selesai. Kamu tetap bisa melihat momen di Galeri Kuma.');
      return;
    }

    if (effectiveRemainingShots <= 0) {
      showNotice('Jatah roll kameramu untuk acara ini sudah habis.');
      return;
    }

    setUploadingFromGallery(true);
    try {
      const registeredName = await ensureGuestNameRegistered();
      const presetId = (sessionData.eventMeta?.lockedPreset || 'ginger') as KumaPresetId;
      const { originalBlob, previewBlob } = await processGalleryFileToBlob(file, presetId);

      const photoId = crypto.randomUUID();
      await addPhotoToQueue({
        id: photoId,
        slug,
        eventId: sessionData.event_id || '',
        sessionToken: getToken(),
        guestName: registeredName || undefined,
        filterUsed: presetId,
        originalBlob,
        previewBlob,
      });

      setEffectiveRemainingShots((prev) => Math.max(0, prev - 1));
      setLiveMomentsCount((prev) => prev + 1);
      showNotice('Foto dari galeri berhasil diberi nuansa analog & masuk ke roll!');
      setActiveTab('camera');
      setHasEnteredCamera(true);
    } catch {
      showNotice('Gagal memproses foto dari galeri.');
    } finally {
      setUploadingFromGallery(false);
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
        if (Array.isArray(data.photos) && data.photos.length > 0) {
          setLiveMomentsCount(data.photos.length);
        }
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

  const handleShareStory = async (photo: GuestPhotoItem) => {
    setSharingStory(true);
    try {
      const eventTitle = sessionData?.eventMeta?.title || sessionData?.title || 'kuma. Moment';
      const storyFile = await buildStoryCardFile(
        photo.originalUrl,
        eventTitle,
        photo.isMine ? guestName || 'Kamu' : photo.guestName
      );

      if (storyFile && navigator.canShare && navigator.canShare({ files: [storyFile] })) {
        await navigator.share({
          files: [storyFile],
          title: eventTitle,
          text: `Momen candid dari ${eventTitle} via kuma.`,
        });
      } else if (storyFile) {
        const url = URL.createObjectURL(storyFile);
        const a = document.createElement('a');
        a.href = url;
        a.download = storyFile.name;
        a.click();
        URL.revokeObjectURL(url);
        showNotice('Kartu Instagram Story 9:16 disimpan! Tinggal unggah ke IG Story.');
      }
    } catch {
      // Pengguna membatalkan share sheet
    } finally {
      setSharingStory(false);
    }
  };

  const handleSavePhoto = async (photo: GuestPhotoItem, index: number) => {
    try {
      const res = await fetch(photo.downloadUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kuma-${slug || 'moment'}-${index + 1}.jpg`;
      a.click();
      URL.revokeObjectURL(url);
      showNotice('Foto HD tersimpan ke perangkat!');
    } catch {
      window.open(photo.downloadUrl, '_blank');
    }
  };

  const handleNativeShare = async (photo: GuestPhotoItem) => {
    const shareUrl = `${window.location.origin}/e/${slug}`;
    const eventTitle = sessionData?.eventMeta?.title || sessionData?.title || 'kuma.';
    try {
      const res = await fetch(photo.previewUrl);
      const blob = await res.blob();
      const file = new File([blob], `kuma-${slug}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: eventTitle,
          text: `Lihat momen dari ${eventTitle} di kuma.: ${shareUrl}`,
        });
        return;
      }
    } catch {}

    if (navigator.share) {
      await navigator
        .share({
          title: eventTitle,
          text: `Ikut abadikan momen di ${eventTitle}!`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      await navigator.clipboard.writeText(shareUrl);
      showNotice('Tautan album acara disalin!');
    }
  };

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

  if (status === 'error' || !sessionData || !slug) {
    const errorView = (() => {
      switch (errorCode) {
        case 'GUEST_QUOTA_FULL':
          return {
            badge: 'KUOTA PENUH',
            title: 'Kuota Kamera Tamu Penuh',
            desc: 'Kuota tamu untuk acara ini sudah terisi penuh. Hubungi penyelenggara acara jika kapasitas perlu ditambah.',
            badgeClass: 'bg-[#B83A2D]/15 text-[#B83A2D]',
          };
        case 'EVENT_CLOSED':
          return {
            badge: 'DITUTUP SEMENTARA',
            title: 'Kamera Sedang Ditutup',
            desc:
              errorMessage ||
              'Akses kamera dan album sedang ditutup sementara oleh penyelenggara acara.',
            badgeClass: 'bg-[#1C1B19]/10 text-[#44403C]',
          };
        case 'EVENT_NOT_OPEN':
          return {
            badge: 'BELUM DIBUKA',
            title: 'Kamera Belum Aktif',
            desc:
              errorMessage ||
              'Kamera acara ini belum dibuka. Silakan buka kembali saat hari acara dimulai.',
            badgeClass: 'bg-amber-600/15 text-amber-800',
          };
        case 'EVENT_EXPIRED':
          return {
            badge: 'BERAKHIR',
            title: 'Masa Simpan Berakhir',
            desc:
              errorMessage ||
              'Masa simpan galeri dan kamera untuk acara ini sudah berakhir.',
            badgeClass: 'bg-[#B83A2D]/15 text-[#B83A2D]',
          };
        case 'EVENT_NOT_FOUND':
          return {
            badge: 'TIDAK DITEMUKAN',
            title: 'Acara Tidak Ditemukan',
            desc: 'Pastikan link atau QR Code acara sudah benar.',
            badgeClass: 'bg-[#B83A2D]/15 text-[#B83A2D]',
          };
        default:
          return {
            badge: 'TIDAK TERSEDIA',
            title: 'Acara Tidak Tersedia',
            desc:
              errorMessage ||
              'Pastikan QR Code valid dan masa aktif acara masih berlaku.',
            badgeClass: 'bg-[#B83A2D]/15 text-[#B83A2D]',
          };
      }
    })();

    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-6 text-center">
        <div className="max-w-sm w-full bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 space-y-4">
          <span
            className={`inline-block font-mono text-xs px-3 py-1 rounded-full font-semibold ${errorView.badgeClass}`}
          >
            {errorView.badge}
          </span>
          <h1 className="font-serif text-3xl text-[#1C1B19] leading-tight">
            {errorView.title}
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            {errorView.desc}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-1 min-h-[42px] px-5 rounded-xl bg-[#1A1916] hover:bg-[#33302B] text-[#FFFDF9] text-xs font-semibold transition cursor-pointer"
          >
            Coba muat ulang
          </button>
        </div>
      </main>
    );
  }

  const meta = sessionData.eventMeta;
  const maxShots = meta?.shotsPerGuest || sessionData.shots_per_guest || 24;
  const eventTitle = meta?.title || sessionData.title;
  const countdownText = formatRemainingCountdown(meta?.expiresAt);
  const maxGuestsLabel =
    !meta?.maxGuests || meta.maxGuests >= 999999 ? '∞' : String(meta.maxGuests);
  const eventShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/e/${slug}`
      : `https://kuma.id/e/${slug}`;

  if (!hasEnteredCamera) {
    return (
      <main className="min-h-screen bg-[#181614] text-[#F7F4EF] flex flex-col justify-between relative overflow-x-hidden">
        {lobbyToast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#AD5D4E] text-white text-xs font-semibold shadow-xl whitespace-nowrap">
            {lobbyToast}
          </div>
        )}

        <input
          ref={galleryFileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePickGalleryUpload}
          className="hidden"
        />

        <div className="relative w-full max-w-md mx-auto">
          <div className="relative h-[44vh] min-h-[300px] max-h-[420px] w-full overflow-hidden">
            {meta?.coverPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={meta.coverPhotoUrl}
                alt={eventTitle}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#4A2E26] via-[#2B221E] to-[#181614] flex flex-col items-center justify-center p-6 text-center">
                <span className="font-mono text-[10px] tracking-[0.25em] uppercase text-[#E7B8AE] mb-2">
                  KUMA. DIGITAL DISPOSABLE
                </span>
                <div className="w-20 h-20 rounded-full border border-white/20 flex items-center justify-center text-3xl bg-white/10">
                  📷
                </div>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-[#181614] via-[#181614]/35 to-black/25" />

            <div className="absolute top-4 inset-x-4 flex items-center justify-between">
              <span className="px-3.5 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/15 font-bold text-sm tracking-tight">
                kuma<span className="text-[#AD5D4E]">.</span>
              </span>

              <button
                type="button"
                onClick={handleOpenVaultFromLobby}
                className="px-3.5 py-1.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 font-mono text-[11px] font-semibold text-[#F7F4EF] transition cursor-pointer"
              >
                Galeri ({liveMomentsCount}) →
              </button>
            </div>
          </div>

          <div className="px-5 -mt-12 relative z-10 space-y-5 pb-6">
            <div className="text-center space-y-1">
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#F7F4EF] leading-tight">
                {eventTitle}
              </h1>
              {meta?.eventDate && (
                <p className="font-mono text-[11px] text-[#A8A29E]">{meta.eventDate}</p>
              )}
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/15 bg-white/[0.04] border border-white/10 rounded-2xl py-3.5 text-center">
              <div className="px-2">
                <p className="font-serif text-xl sm:text-2xl font-bold text-[#F7F4EF]">
                  {liveMomentsCount}
                </p>
                <p className="font-mono text-[10px] text-[#A8A29E] mt-0.5">Momen</p>
              </div>
              <div className="px-2">
                <p className="font-serif text-xl sm:text-2xl font-bold text-[#F7F4EF]">
                  {countdownText}
                </p>
                <p className="font-mono text-[10px] text-[#A8A29E] mt-0.5">Tersisa</p>
              </div>
              <div className="px-2">
                <p className="font-serif text-xl sm:text-2xl font-bold text-[#F7F4EF]">
                  {meta?.activeGuests || 1}
                  <span className="text-xs font-normal text-[#A8A29E]">/{maxGuestsLabel}</span>
                </p>
                <p className="font-mono text-[10px] text-[#A8A29E] mt-0.5">Orang</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#A8A29E]">Nama panggilanmu di album:</span>
                <span className="font-mono text-[#E7B8AE]">
                  Sisa {effectiveRemainingShots}/{maxShots} jepretan
                </span>
              </div>
              <input
                type="text"
                maxLength={35}
                placeholder="Tulis nama panggilanmu (misal: Ajeng / Dimas)"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-white/[0.07] border border-white/15 focus:border-[#AD5D4E] text-sm text-[#F7F4EF] placeholder:text-[#78716C] outline-none"
              />
            </div>

            <div className="flex items-stretch gap-2.5">
              <button
                type="button"
                onClick={
                  meta?.isCameraOpen === false
                    ? handleOpenVaultFromLobby
                    : handleOpenCameraFromLobby
                }
                className="flex-1 h-14 rounded-2xl bg-[#F7F4EF] hover:bg-white text-[#181614] font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg transition active:scale-[0.98] cursor-pointer"
              >
                {meta?.isCameraOpen === false ? (
                  <>
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <span>Lihat Galeri Kuma</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                      />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                    <span>Buka Kamera</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                aria-label="Tampilkan QR Acara"
                title="Bagikan QR ke Teman Sebelah"
                className="w-14 h-14 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-[#F7F4EF] flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 3h6v6H3V3zm12 0h6v6h-6V3zM3 15h6v6H3v-6zm12 0h2v2h-2v-2zm4 0h2v2h-2v-2zm-4 4h2v2h-2v-2zm4 0h2v2h-2v-2z"
                  />
                </svg>
              </button>

              <button
                type="button"
                disabled={uploadingFromGallery || meta?.isCameraOpen === false}
                onClick={() => {
                  if (meta?.isCameraOpen === false) return;
                  galleryFileInputRef.current?.click();
                }}
                aria-label="Upload Foto dari Galeri"
                title={
                  meta?.isCameraOpen === false
                    ? 'Masa memotret sudah selesai'
                    : 'Upload Foto dari Galeri HP'
                }
                className={`w-14 h-14 rounded-2xl bg-white/[0.08] border border-white/15 text-[#F7F4EF] flex items-center justify-center transition shrink-0 ${
                  meta?.isCameraOpen === false
                    ? 'opacity-35 cursor-not-allowed'
                    : 'hover:bg-white/[0.14] cursor-pointer disabled:opacity-50'
                }`}
              >
                {uploadingFromGallery ? (
                  <span className="font-mono text-[10px]">...</span>
                ) : (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                )}
              </button>
            </div>

            {meta?.isCameraOpen === false && (
              <p className="text-[11px] text-amber-200/90 text-center leading-snug">
                Masa memotret sudah selesai. Kamu tetap bisa membuka momen di Galeri Kuma.
              </p>
            )}

            <Link
              href={`/?ref=${encodeURIComponent(slug)}`}
              className="block rounded-2xl bg-[#F7F4EF] hover:bg-white text-[#181614] p-4 transition shadow-md group"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                    SUKA KAMERA DI ACARA INI?
                  </p>
                  <p className="font-serif text-lg font-bold text-[#181614] leading-snug">
                    Buat acaramu sendiri
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#181614] text-[#F7F4EF] flex items-center justify-center text-sm group-hover:translate-x-0.5 transition-transform shrink-0">
                  →
                </span>
              </div>
            </Link>
          </div>
        </div>

        {showQrModal && (
          <div
            onClick={() => setShowQrModal(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-xs w-full rounded-3xl bg-[#F7F4EF] text-[#1C1B19] p-6 text-center space-y-4 shadow-2xl"
            >
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                BAGIKAN KE TAMU LAIN
              </span>
              <h3 className="font-serif text-2xl font-bold leading-tight">{eventTitle}</h3>
              <div className="bg-white p-4 rounded-2xl border border-[#E6DDD2] inline-flex items-center justify-center mx-auto w-52 h-52">
                {qrModalDataUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrModalDataUrl}
                      alt="QR Code Acara"
                      className="w-44 h-44 object-contain"
                    />
                  </>
                ) : qrModalError ? (
                  <p className="text-[11px] text-[#9E2F24] leading-snug px-2">
                    Gagal membuat QR. Bagikan tautan di bawah secara manual.
                  </p>
                ) : (
                  <p className="text-[11px] font-mono text-[#57534E]">
                    Memuat QR...
                  </p>
                )}
              </div>
              <p className="font-mono text-[10px] text-[#6B665E] break-all">
                {eventShareUrl}
              </p>
              <p className="text-xs text-[#57534E]">
                Arahkan kamera HP temanmu ke QR ini untuk langsung bergabung ke album.
              </p>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-full py-3 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-xs font-bold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </main>
    );
  }

  const isLightVaultView = activeTab === 'vault' && !isVaultLocked;

  return (
    <main
      className={`min-h-screen transition-colors ${
        isLightVaultView ? 'bg-[#F7F4EF] text-[#1C1B19]' : 'bg-[#1C1B19] text-[#F7F4EF]'
      }`}
    >
      {lobbyToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full bg-[#AD5D4E] text-white text-xs font-semibold shadow-xl whitespace-nowrap">
          {lobbyToast}
        </div>
      )}

      <div className="max-w-md mx-auto pt-3 px-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setHasEnteredCamera(false)}
              className={`font-bold text-base shrink-0 cursor-pointer ${
                isLightVaultView ? 'text-[#1C1B19]' : 'text-[#F7F4EF]'
              }`}
              title="Kembali ke Cover Acara"
            >
              ← kuma<span className="text-[#B83A2D]">.</span>
            </button>
            <span
              className={`text-xs truncate ${
                isLightVaultView ? 'text-[#57534E]' : 'text-[#A8A29E]'
              }`}
            >
              - {eventTitle}
            </span>
          </div>
          <span
            className={`text-[11px] font-mono shrink-0 ${
              isLightVaultView ? 'text-[#57534E]' : 'text-[#A8A29E]'
            }`}
          >
            @{guestName || 'tamu'}
          </span>
        </div>

        <div
          className={`grid grid-cols-2 p-1 rounded-full border ${
            isLightVaultView
              ? 'bg-[#EFECE6] border-[#DFD9CE]'
              : 'bg-[#2B2926] border-white/10'
          }`}
        >
          <button
            type="button"
            disabled={meta?.isCameraOpen === false}
            onClick={() => {
              if (meta?.isCameraOpen === false) return;
              setActiveTab('camera');
            }}
            className={`py-1.5 text-xs font-semibold rounded-full transition ${
              meta?.isCameraOpen === false
                ? 'opacity-45 cursor-not-allowed text-[#78716C]'
                : activeTab === 'camera'
                ? 'bg-[#B83A2D] text-[#F7F4EF] cursor-pointer'
                : isLightVaultView
                ? 'text-[#57534E] cursor-pointer'
                : 'text-[#A8A29E] cursor-pointer'
            }`}
          >
            {meta?.isCameraOpen === false ? 'Kamera Ditutup' : 'Kamera Bidik'}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('vault');
              void loadGuestVault();
            }}
            className={`py-1.5 text-xs font-semibold rounded-full transition cursor-pointer ${
              activeTab === 'vault'
                ? 'bg-[#B83A2D] text-[#F7F4EF]'
                : isLightVaultView
                ? 'text-[#57534E]'
                : 'text-[#A8A29E]'
            }`}
          >
            Galeri Kuma
          </button>
        </div>
        {meta?.isCameraOpen === false && (
          <p
            className={`text-[11px] text-center leading-snug rounded-xl px-3 py-2 border ${
              isLightVaultView
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-900'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
            }`}
          >
            Masa memotret sudah selesai. Kamu tetap bisa melihat momen di Galeri Kuma.
          </p>
        )}
      </div>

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
        <div className="max-w-md mx-auto px-4 pt-8 pb-12">
          <div className="bg-[#2B2926] border border-white/10 rounded-3xl p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#B83A2D]/20 text-[#B83A2D] flex items-center justify-center mx-auto text-xl">
              🔒
            </div>
            <span className="inline-block font-mono text-[11px] px-3 py-1 rounded-full bg-[#1C1B19] text-amber-300">
              GALERI KUMA TERKUNCI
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
              className="w-full py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs transition cursor-pointer"
            >
              Kembali Memotret →
            </button>
          </div>
        </div>
      ) : (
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
                  ? 'Ketuk foto untuk Story IG, Save, & Share'
                  : 'Hanya menampilkan foto dari kameramu'}
              </p>
            </div>
            <button
              type="button"
              onClick={loadGuestVault}
              className="px-3 py-1.5 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] hover:border-[#B83A2D] text-[11px] font-semibold shrink-0 cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {galleryMode === 'all_photos' && (
            <div className="grid grid-cols-2 bg-[#EFECE6] p-1 rounded-full border border-[#DFD9CE]">
              <button
                type="button"
                onClick={() => setVaultFilter('all')}
                className={`py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  vaultFilter === 'all' ? 'bg-[#1C1B19] text-[#F7F4EF]' : 'text-[#57534E]'
                }`}
              >
                Semua Tamu ({galleryPhotos.length})
              </button>
              <button
                type="button"
                onClick={() => setVaultFilter('mine')}
                className={`py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  vaultFilter === 'mine' ? 'bg-[#1C1B19] text-[#F7F4EF]' : 'text-[#57534E]'
                }`}
              >
                Foto Kamu ({galleryPhotos.filter((p) => p.isMine).length})
              </button>
            </div>
          )}

          {loadingGallery ? (
            <p className="text-center font-mono text-xs text-[#57534E] py-12">
              Membuka Galeri Kuma...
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
                  className="aspect-[3/4] bg-[#1C1B19] rounded-2xl overflow-hidden relative group text-left w-full shadow-sm border border-[#DFD9CE]"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    className="w-full h-full block cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.previewUrl}
                      alt="Hasil jepretan kuma."
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </button>
                  <span className="pointer-events-none absolute bottom-2 left-2 bg-black/65 backdrop-blur-sm text-[#F7F4EF] text-[10px] px-2.5 py-0.5 rounded-full">
                    {photo.isMine ? 'Kamu' : photo.guestName}
                  </span>
                  {sessionData?.eventMeta?.allowLikes !== false && (
                    <button
                      type="button"
                      disabled={likingPhotoId === photo.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleTogglePhotoLike(photo);
                      }}
                      aria-label={photo.likedByMe ? 'Batal suka foto' : 'Sukai foto'}
                      className={`absolute bottom-2 right-2 h-7 px-2.5 rounded-full backdrop-blur-sm text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                        photo.likedByMe
                          ? 'bg-[#B83A2D] text-[#F7F4EF]'
                          : 'bg-black/65 text-[#F7F4EF] hover:bg-black/80'
                      }`}
                    >
                      <span>{photo.likedByMe ? '♥' : '♡'}</span>
                      <span>{photo.likesCount ?? 0}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {lightboxIndex !== null && displayedPhotos[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const diff = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            if (diff < -45 && lightboxIndex < displayedPhotos.length - 1) {
              setLightboxIndex(lightboxIndex + 1);
            } else if (diff > 45 && lightboxIndex > 0) {
              setLightboxIndex(lightboxIndex - 1);
            }
            touchStartX.current = null;
          }}
          className="fixed inset-0 z-50 bg-[#121110]/95 backdrop-blur-md flex flex-col justify-between p-4 text-[#F7F4EF]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full mx-auto flex items-center justify-between pt-1"
          >
            <div className="flex items-center gap-2.5">
              <span className="font-bold text-sm text-[#F7F4EF]">
                {displayedPhotos[lightboxIndex].isMine
                  ? guestName || 'Kamu'
                  : displayedPhotos[lightboxIndex].guestName}
              </span>
              <span className="font-mono text-xs text-[#A8A29E]">
                {lightboxIndex + 1} / {displayedPhotos.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Tutup Foto"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center my-3 min-h-0 max-w-md w-full mx-auto"
          >
            {lightboxIndex > 0 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex - 1)}
                aria-label="Foto Sebelumnya"
                className="absolute left-2 z-10 w-9 h-9 rounded-full bg-black/55 border border-white/15 text-white flex items-center justify-center text-lg cursor-pointer"
              >
                ‹
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayedPhotos[lightboxIndex].originalUrl}
              alt="Foto Resolusi Asli"
              className="max-h-[72vh] max-w-full object-contain rounded-2xl shadow-2xl"
            />

            {lightboxIndex < displayedPhotos.length - 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex(lightboxIndex + 1)}
                aria-label="Foto Berikutnya"
                className="absolute right-2 z-10 w-9 h-9 rounded-full bg-black/55 border border-white/15 text-white flex items-center justify-center text-lg cursor-pointer"
              >
                ›
              </button>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full mx-auto pb-3 flex items-center justify-center gap-3"
          >
            {sessionData?.eventMeta?.allowLikes !== false && (
              <button
                type="button"
                disabled={likingPhotoId === displayedPhotos[lightboxIndex].id}
                onClick={() => void handleTogglePhotoLike(displayedPhotos[lightboxIndex])}
                className={`h-12 px-4 rounded-full border font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                  displayedPhotos[lightboxIndex].likedByMe
                    ? 'bg-[#B83A2D] border-[#B83A2D] text-[#F7F4EF]'
                    : 'bg-white/12 hover:bg-white/20 border-white/15 text-[#F7F4EF]'
                }`}
              >
                <span>{displayedPhotos[lightboxIndex].likedByMe ? '♥' : '♡'}</span>
                <span>{displayedPhotos[lightboxIndex].likesCount ?? 0}</span>
              </button>
            )}

            <button
              type="button"
              disabled={sharingStory}
              onClick={() => handleShareStory(displayedPhotos[lightboxIndex])}
              className="h-12 px-5 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-[#F7F4EF] font-semibold text-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
              <span>{sharingStory ? 'Menyiapkan...' : 'Story'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSavePhoto(displayedPhotos[lightboxIndex], lightboxIndex)}
              className="h-12 px-5 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-[#F7F4EF] font-semibold text-xs flex items-center gap-2 transition cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
              </svg>
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={() => handleNativeShare(displayedPhotos[lightboxIndex])}
              aria-label="Bagikan Foto"
              className="w-12 h-12 rounded-full bg-[#F7F4EF] hover:bg-white text-[#181614] flex items-center justify-center shadow-lg transition cursor-pointer shrink-0"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
            </button>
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