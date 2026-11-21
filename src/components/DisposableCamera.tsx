// Lokasi: src/components/DisposableCamera.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { addPhotoToQueue } from '@/lib/offlineQueue';
import { usePhotoUploadQueue } from '@/hooks/usePhotoUploadQueue';

type FrameTheme = 'klasik' | 'terakota' | 'malam';

interface DisposableCameraProps {
  slug: string;
  eventId: string;
  initialRemainingShots: number;
}

const THEME_CONFIG: Record<
  FrameTheme,
  {
    label: string;
    cssFilter: string;
    canvasFilter: string;
    previewBorderClass: string;
  }
> = {
  klasik: {
    label: 'Klasik',
    cssFilter: 'contrast(1.08) saturate(1.15) sepia(0.14) brightness(1.02)',
    canvasFilter: 'contrast(1.08) saturate(1.15) sepia(0.14) brightness(1.02)',
    previewBorderClass: 'border-neutral-800',
  },
  terakota: {
    label: 'Terakota',
    cssFilter: 'contrast(1.05) saturate(1.12) sepia(0.22) brightness(1.03)',
    canvasFilter: 'contrast(1.05) saturate(1.12) sepia(0.22) brightness(1.03)',
    previewBorderClass: 'border-[#E8D8C8] border-[10px] border-b-[28px]',
  },
  malam: {
    label: 'Malam',
    cssFilter: 'contrast(1.22) saturate(0.92) brightness(1.06)',
    canvasFilter: 'contrast(1.22) saturate(0.92) brightness(1.06)',
    previewBorderClass: 'border-neutral-900 border-[10px] border-b-[28px]',
  },
};

function formatFilmDate(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}

export default function DisposableCamera({
  slug,
  eventId,
  initialRemainingShots,
}: DisposableCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [selectedTheme, setSelectedTheme] = useState<FrameTheme>('klasik');
  const [remainingShots, setRemainingShots] = useState<number>(initialRemainingShots);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [flashEffect, setFlashEffect] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const getSessionToken = useCallback(() => {
    const key = `dispo_token_${slug}`;
    let token = localStorage.getItem(key);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(key, token);
    }
    return token;
  }, [slug]);

  const { pendingCount, isSyncing, isOnline } = usePhotoUploadQueue({
    slug,
    onRemainingShotsSync: (serverRemaining) => {
      setRemainingShots((prev) => Math.min(prev, serverRemaining));
    },
  });

  useEffect(() => {
    let active = true;

    const initStream = async () => {
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
        }

        const mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 2560 },
            height: { ideal: 1920 },
          },
        });

        if (!active) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = mediaStream;
        setCameraError(null);

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (active) {
          setCameraError(
            'Izin kamera belum aktif. Ketuk ikon gembok/pengaturan di sebelah alamat browser lalu izinkan akses Kamera.'
          );
        }
      }
    };

    void initStream();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [facingMode]);

  const renderFramedPhoto = (
    video: HTMLVideoElement,
    theme: FrameTheme,
    isFrontCamera: boolean
  ): HTMLCanvasElement => {
    const srcW = video.videoWidth || 1280;
    const srcH = video.videoHeight || 960;
    const outputCanvas = document.createElement('canvas');
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');

    const dateStamp = formatFilmDate(new Date());

    if (theme === 'klasik') {
      outputCanvas.width = srcW;
      outputCanvas.height = srcH;

      ctx.save();
      ctx.filter = THEME_CONFIG.klasik.canvasFilter;
      if (isFrontCamera) {
        ctx.translate(srcW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, srcW, srcH);
      ctx.restore();

      const fontSize = Math.max(22, Math.round(srcW * 0.028));
      ctx.font = `bold ${fontSize}px monospace`;
      ctx.fillStyle = '#FF7A1A';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = 6;
      ctx.textAlign = 'right';
      ctx.fillText(dateStamp, srcW - Math.round(srcW * 0.045), srcH - Math.round(srcH * 0.045));
      return outputCanvas;
    }

    const sidePad = Math.round(srcW * 0.045);
    const topPad = Math.round(srcW * 0.045);
    const bottomPad = Math.round(srcW * 0.135);

    outputCanvas.width = srcW + sidePad * 2;
    outputCanvas.height = srcH + topPad + bottomPad;

    ctx.fillStyle = theme === 'terakota' ? '#EFE3D6' : '#141414';
    ctx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);

    ctx.save();
    ctx.filter = THEME_CONFIG[theme].canvasFilter;
    if (isFrontCamera) {
      ctx.translate(sidePad + srcW, topPad);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, srcW, srcH);
    } else {
      ctx.drawImage(video, sidePad, topPad, srcW, srcH);
    }
    ctx.restore();

    const labelSize = Math.max(20, Math.round(srcW * 0.025));
    ctx.font = `600 ${labelSize}px monospace`;
    ctx.fillStyle = theme === 'terakota' ? '#7C4A32' : '#D4D4D4';
    ctx.textAlign = 'center';
    ctx.fillText(
      dateStamp,
      outputCanvas.width / 2,
      srcH + topPad + Math.round(bottomPad * 0.62)
    );

    return outputCanvas;
  };

  const handleCapture = async () => {
    if (remainingShots <= 0 || isCapturing || !videoRef.current) return;

    setIsCapturing(true);
    setFlashEffect(true);
    window.setTimeout(() => setFlashEffect(false), 180);

    try {
      const video = videoRef.current;
      const framedCanvas = renderFramedPhoto(
        video,
        selectedTheme,
        facingMode === 'user'
      );

      const originalBlob = await new Promise<Blob | null>((resolve) =>
        framedCanvas.toBlob(resolve, 'image/jpeg', 0.92)
      );
      if (!originalBlob) throw new Error('Gagal memproses foto HD');

      const previewCanvas = document.createElement('canvas');
      const targetWidth = 480;
      const scale = targetWidth / framedCanvas.width;
      previewCanvas.width = targetWidth;
      previewCanvas.height = Math.round(framedCanvas.height * scale);

      const previewCtx = previewCanvas.getContext('2d');
      previewCtx?.drawImage(
        framedCanvas,
        0,
        0,
        previewCanvas.width,
        previewCanvas.height
      );

      const previewBlob = await new Promise<Blob | null>((resolve) =>
        previewCanvas.toBlob(resolve, 'image/jpeg', 0.72)
      );

      setRemainingShots((prev) => Math.max(0, prev - 1));

      await addPhotoToQueue({
        id: crypto.randomUUID(),
        slug,
        eventId,
        sessionToken: getSessionToken(),
        filterUsed: selectedTheme,
        originalBlob,
        previewBlob: previewBlob || originalBlob,
      });
    } catch (err) {
      console.error('Capture error:', err);
      alert('Gagal mengambil gambar. Silakan coba lagi.');
    } finally {
      setIsCapturing(false);
    }
  };

  const activeTheme = THEME_CONFIG[selectedTheme];

  return (
    <div className="max-w-md mx-auto px-4 pt-3 pb-8 flex flex-col gap-4 select-none">
      <div className="flex items-center justify-between bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-block px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono font-bold">
            {remainingShots} EXP
          </span>
          <span className="text-neutral-400">sisa jepretan</span>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          {!isOnline ? (
            <span className="text-amber-400 font-medium">
              Offline ({pendingCount} tersimpan di HP)
            </span>
          ) : isSyncing || pendingCount > 0 ? (
            <span className="text-sky-400 font-medium">
              Mengunggah ({pendingCount})...
            </span>
          ) : (
            <span className="text-emerald-400 font-medium">Tersinkronisasi</span>
          )}
        </div>
      </div>

      {/* Viewfinder Kamera */}
      <div
        className={`relative aspect-3/4 w-full bg-black rounded-2xl overflow-hidden shadow-2xl transition-all ${activeTheme.previewBorderClass}`}
      >
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-neutral-900">
            <p className="text-sm font-semibold text-red-400 mb-2">Kamera Tidak Aktif</p>
            <p className="text-xs text-neutral-300 leading-relaxed">{cameraError}</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            style={{
              filter: activeTheme.cssFilter,
              transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
            }}
            className="w-full h-full object-cover"
          />
        )}

        {flashEffect && (
          <div className="absolute inset-0 bg-white z-30 pointer-events-none" />
        )}

        {remainingShots <= 0 && !cameraError && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20">
            <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              0 EXP
            </span>
            <h2 className="text-lg font-bold mt-1">Rol Film Kamu Sudah Habis</h2>
            <p className="text-xs text-neutral-300 mt-2 leading-relaxed">
              Semua jepretanmu otomatis tersimpan. Buka tab <strong>Hasil Foto</strong> di
              atas untuk melihat dan menyimpan fotomu ke galeri HP.
            </p>
          </div>
        )}
      </div>

      {/* Pemilih 3 Tema Bingkai */}
      <div className="flex items-center justify-center gap-2">
        {(Object.keys(THEME_CONFIG) as FrameTheme[]).map((themeKey) => (
          <button
            key={themeKey}
            type="button"
            onClick={() => setSelectedTheme(themeKey)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
              selectedTheme === themeKey
                ? 'bg-amber-500 text-black'
                : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white'
            }`}
          >
            {THEME_CONFIG[themeKey].label}
          </button>
        ))}
      </div>

      {/* Kontrol Rana & Balik Kamera */}
      <div className="flex items-center justify-between px-6 pt-1">
        <div className="w-12" />

        <button
          type="button"
          onClick={handleCapture}
          disabled={remainingShots <= 0 || isCapturing || Boolean(cameraError)}
          aria-label="Ambil Foto"
          className="w-20 h-20 rounded-full border-4 border-amber-500 p-1.5 flex items-center justify-center active:scale-95 transition disabled:opacity-35"
        >
          <span className="w-full h-full rounded-full bg-white block" />
        </button>

        <button
          type="button"
          onClick={() =>
            setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
          }
          disabled={Boolean(cameraError)}
          aria-label="Balik Kamera"
          className="w-12 h-12 rounded-full bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 flex items-center justify-center text-xs font-bold text-neutral-200 active:scale-95 transition"
        >
          Flip
        </button>
      </div>
    </div>
  );
}