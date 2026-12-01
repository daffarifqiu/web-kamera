'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { addPhotoToQueue } from '@/lib/offlineQueue';
import { usePhotoUploadQueue } from '@/hooks/usePhotoUploadQueue';

export type KumaPresetId = 'ginger' | 'salatiga' | 'kopeng' | 'digicam';
export type KumaFrameTheme = 'paper' | 'terracotta' | 'strip35';

interface DisposableCameraProps {
  slug: string;
  eventId: string;
  initialRemainingShots: number;
  maxShots?: number;
  guestName?: string;
  lockedPreset?: string | null;
  frameTheme?: KumaFrameTheme;
  onOpenVault?: () => void;
  onRemainingChange?: (nextRemaining: number) => void;
}

export const KUMA_PRESETS: Record<
  KumaPresetId,
  {
    id: KumaPresetId;
    label: string;
    shortLabel: string;
    cssFilter: string;
    canvasFilter: string;
  }
> = {
  ginger: {
    id: 'ginger',
    label: 'KUMA GINGER 400',
    shortLabel: 'Ginger 400',
    cssFilter: 'sepia(0.18) saturate(1.22) contrast(1.06) brightness(1.02)',
    canvasFilter: 'sepia(0.18) saturate(1.22) contrast(1.06) brightness(1.02)',
  },
  salatiga: {
    id: 'salatiga',
    label: 'SALATIGA 200',
    shortLabel: 'Salatiga 200',
    cssFilter: 'saturate(0.95) contrast(1.08) hue-rotate(-6deg) brightness(1.03)',
    canvasFilter: 'saturate(0.95) contrast(1.08) hue-rotate(-6deg) brightness(1.03)',
  },
  kopeng: {
    id: 'kopeng',
    label: 'KOPENG MONO',
    shortLabel: 'Kopeng Mono',
    cssFilter: 'grayscale(1) contrast(1.24) brightness(0.98)',
    canvasFilter: 'grayscale(1) contrast(1.24) brightness(0.98)',
  },
  digicam: {
    id: 'digicam',
    label: 'DIGICAM 04',
    shortLabel: 'Digicam 04',
    cssFilter: 'saturate(1.32) contrast(1.12) brightness(1.05)',
    canvasFilter: 'saturate(1.32) contrast(1.12) brightness(1.05)',
  },
};

function isValidPreset(val?: string | null): val is KumaPresetId {
  return val === 'ginger' || val === 'salatiga' || val === 'kopeng' || val === 'digicam';
}

function formatKumaDateStamp(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `kuma. • ${dd}.${mm}.${yy}`;
}

export default function DisposableCamera({
  slug,
  eventId,
  initialRemainingShots,
  maxShots = 24,
  guestName,
  lockedPreset,
  frameTheme = 'paper',
  onOpenVault,
  onRemainingChange,
}: DisposableCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const normalizedLockedPreset = isValidPreset(lockedPreset) ? lockedPreset : null;

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [selectedPreset, setSelectedPreset] = useState<KumaPresetId>(
    normalizedLockedPreset || 'ginger'
  );
  const [flashEnabled, setFlashEnabled] = useState<boolean>(true);
  const [remainingShots, setRemainingShots] = useState<number>(initialRemainingShots);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [flashEffect, setFlashEffect] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    if (normalizedLockedPreset) {
      setSelectedPreset(normalizedLockedPreset);
    }
  }, [normalizedLockedPreset]);

  const getSessionToken = useCallback(() => {
    const key = `dispo_token_${slug}`;
    let token = localStorage.getItem(key);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(key, token);
    }
    return token;
  }, [slug]);

  const { pendingCount, isSyncing, isOnline, lastUploadError, clearStuckQueue } = usePhotoUploadQueue({
    slug,
    onRemainingShotsSync: (serverRemaining) => {
      setRemainingShots((prev) => {
        const next = Math.min(prev, serverRemaining);
        onRemainingChange?.(next);
        return next;
      });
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

  const renderAnalogPhoto = (
    video: HTMLVideoElement,
    presetId: KumaPresetId,
    theme: KumaFrameTheme,
    isFrontCamera: boolean
  ): HTMLCanvasElement => {
    const rawW = video.videoWidth || 1280;
    const rawH = video.videoHeight || 960;
    const maxDim = 2400;
    const scaleDown = Math.max(rawW, rawH) > maxDim ? maxDim / Math.max(rawW, rawH) : 1;
    const srcW = Math.round(rawW * scaleDown);
    const srcH = Math.round(rawH * scaleDown);
    const outputCanvas = document.createElement('canvas');
    const ctx = outputCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');

    const dateStamp = formatKumaDateStamp(new Date());
    const presetSpec = KUMA_PRESETS[presetId];

    // Bingkai kertas hangat / terakota / 35mm strip
    const sidePad = Math.round(srcW * 0.045);
    const topPad = Math.round(srcW * 0.045);
    const bottomPad = Math.round(srcW * 0.13);

    outputCanvas.width = srcW + sidePad * 2;
    outputCanvas.height = srcH + topPad + bottomPad;

    if (theme === 'terracotta') {
      ctx.fillStyle = '#EFE3D6';
    } else if (theme === 'strip35') {
      ctx.fillStyle = '#1C1B19';
    } else {
      ctx.fillStyle = '#F7F4EF';
    }
    ctx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);

    ctx.save();
    ctx.filter = presetSpec.canvasFilter;
    if (isFrontCamera) {
      ctx.translate(sidePad + srcW, topPad);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, srcW, srcH);
    } else {
      ctx.drawImage(video, sidePad, topPad, srcW, srcH);
    }
    ctx.restore();

    // Stempel tanggal analog di pojok kanan bawah foto
    const stampSize = Math.max(20, Math.round(srcW * 0.024));
    ctx.font = `bold ${stampSize}px monospace`;
    ctx.fillStyle = '#F59E0B';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 5;
    ctx.textAlign = 'right';
    ctx.fillText(
      dateStamp,
      sidePad + srcW - Math.round(srcW * 0.03),
      topPad + srcH - Math.round(srcH * 0.035)
    );

    // Keterangan kecil di margin bingkai bawah
    ctx.shadowBlur = 0;
    const footerSize = Math.max(18, Math.round(srcW * 0.02));
    ctx.font = `600 ${footerSize}px monospace`;
    ctx.fillStyle =
      theme === 'strip35' ? '#A8A29E' : theme === 'terracotta' ? '#8C3226' : '#57534E';
    ctx.textAlign = 'left';
    const captionLeft = guestName ? `Oleh: ${guestName}` : presetSpec.label;
    ctx.fillText(captionLeft, sidePad, srcH + topPad + Math.round(bottomPad * 0.62));

    ctx.textAlign = 'right';
    ctx.fillText(presetSpec.shortLabel, sidePad + srcW, srcH + topPad + Math.round(bottomPad * 0.62));

    return outputCanvas;
  };

  const handleCapture = async () => {
    if (remainingShots <= 0 || isCapturing || !videoRef.current) return;

    setIsCapturing(true);
    if (flashEnabled) {
      setFlashEffect(true);
      window.setTimeout(() => setFlashEffect(false), 180);
    }

    try {
      const video = videoRef.current;
      const activePresetId = normalizedLockedPreset || selectedPreset;
      const framedCanvas = renderAnalogPhoto(
        video,
        activePresetId,
        frameTheme,
        facingMode === 'user'
      );

      const originalBlob = await new Promise<Blob | null>((resolve) =>
        framedCanvas.toBlob(resolve, 'image/jpeg', 0.95)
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

      setRemainingShots((prev) => {
        const next = Math.max(0, prev - 1);
        onRemainingChange?.(next);
        return next;
      });

      await addPhotoToQueue({
        id: crypto.randomUUID(),
        slug,
        eventId,
        sessionToken: getSessionToken(),
        filterUsed: activePresetId,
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

  const activePreset = KUMA_PRESETS[normalizedLockedPreset || selectedPreset];
  const shotsTaken = Math.max(0, maxShots - remainingShots);

  return (
    <div className="max-w-md mx-auto px-4 pt-2 pb-8 flex flex-col gap-3.5 select-none">
      {/* Top HUD Status Bar */}
      <div className="flex items-center justify-between bg-[#2B2926] border border-white/10 rounded-full px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 text-[11px]">
          {!isOnline ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="text-amber-300 font-medium">
                Offline ({pendingCount} tersimpan)
              </span>
            </>
          ) : isSyncing || pendingCount > 0 ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-amber-300 font-medium">
                Mengunggah ({pendingCount})...
              </span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-[#6E7A67]" />
              <span className="text-[#A8A29E] font-medium">Tersinkronisasi</span>
            </>
          )}
        </div>

        <span className="font-mono font-semibold text-[#F7F4EF] text-xs px-2.5 py-0.5 rounded-full bg-[#1C1B19] border border-white/10">
          {String(remainingShots).padStart(2, '0')} / {maxShots} EXP
        </span>
      </div>

      {lastUploadError && (
        <div className="bg-[#B83A2D]/20 border border-[#B83A2D] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] text-[#F7F4EF]">
          <span className="truncate">Info unggah: {lastUploadError}</span>
          <button
            type="button"
            onClick={() => void clearStuckQueue()}
            className="px-2.5 py-1 rounded-full bg-[#B83A2D] text-white font-semibold shrink-0"
          >
            Bersihkan
          </button>
        </div>
      )}

      {/* Viewfinder 4:5 */}
      <div className="relative aspect-[4/5] w-full bg-[#2B2926] rounded-[26px] overflow-hidden shadow-2xl border border-white/10">
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#2B2926]">
            <p className="font-serif text-xl text-[#F7F4EF] mb-2">Kamera Belum Aktif</p>
            <p className="text-xs text-[#A8A29E] leading-relaxed">{cameraError}</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            style={{
              filter: activePreset.cssFilter,
              transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
            }}
            className="w-full h-full object-cover"
          />
        )}

        {/* Overlay HUD di dalam Viewfinder */}
        {!cameraError && remainingShots > 0 && (
          <>
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
              <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm font-mono text-[10px] text-[#F7F4EF]">
                {activePreset.label}
                {normalizedLockedPreset ? ' 🔒' : ''}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm font-mono text-[10px] text-amber-300">
                {flashEnabled ? '⚡ FLASH ON' : 'FLASH OFF'}
              </span>
            </div>

            {/* Reticle Tengah */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <div className="w-16 h-16 rounded-full border border-white/30 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B83A2D]" />
              </div>
            </div>

            {/* Pratinjau Stempel Tanggal */}
            <div className="absolute bottom-3 right-3.5 pointer-events-none z-10">
              <span className="font-mono text-[11px] text-amber-300/90 drop-shadow">
                {formatKumaDateStamp(new Date())}
              </span>
            </div>
          </>
        )}

        {flashEffect && (
          <div className="absolute inset-0 bg-[#F7F4EF] z-30 pointer-events-none" />
        )}

        {/* Layar Roll Habis (0 / 24 EXP) */}
        {remainingShots <= 0 && !cameraError && (
          <div className="absolute inset-0 bg-[#1C1B19]/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-20 space-y-3">
            <span className="px-3 py-1 rounded-full bg-[#B83A2D]/20 text-[#B83A2D] font-mono text-xs font-semibold">
              00 / {maxShots} EXP
            </span>
            <h2 className="font-serif text-3xl text-[#F7F4EF]">Roll Filmmu Sudah Habis</h2>
            <p className="text-xs text-[#A8A29E] leading-relaxed max-w-xs">
              Terima kasih telah mengabadikan momen terbaik hari ini. Semua jepretanmu
              tersimpan aman di Kuma Vault.
            </p>
            {onOpenVault && (
              <button
                type="button"
                onClick={onOpenVault}
                className="mt-2 px-6 py-3 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs transition"
              >
                Buka Kuma Vault →
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bar Pemilih 4 Preset Film (atau Info Preset Dikunci Host) */}
      {normalizedLockedPreset ? (
        <div className="bg-[#2B2926] border border-white/10 rounded-full px-4 py-2 text-center text-[11px] font-mono text-[#A8A29E]">
          Preset Acara Dikunci Host:{' '}
          <strong className="text-[#F7F4EF]">{activePreset.label}</strong>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-1.5">
          {(Object.keys(KUMA_PRESETS) as KumaPresetId[]).map((presetKey) => {
            const item = KUMA_PRESETS[presetKey];
            const isSelected = selectedPreset === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() => setSelectedPreset(presetKey)}
                className={`py-2 px-1.5 rounded-xl font-mono text-[10px] transition border truncate ${
                  isSelected
                    ? 'bg-[#B83A2D] border-[#B83A2D] text-[#F7F4EF] font-semibold'
                    : 'bg-[#2B2926] border-white/5 text-[#A8A29E] hover:text-white'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Deck Kontrol Bawah */}
      <div className="flex items-center justify-between px-3 pt-1">
        {/* Kiri: Flash & Flip */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlashEnabled((prev) => !prev)}
            aria-label="Toggle Flash"
            className={`w-11 h-11 rounded-full border flex items-center justify-center text-xs font-mono transition ${
              flashEnabled
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                : 'bg-[#2B2926] border-white/10 text-[#A8A29E]'
            }`}
          >
            ⚡
          </button>
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
            }
            disabled={Boolean(cameraError)}
            aria-label="Balik Kamera"
            className="w-11 h-11 rounded-full bg-[#2B2926] border border-white/10 hover:bg-white/10 flex items-center justify-center text-[11px] font-mono text-[#F7F4EF] active:scale-95 transition"
          >
            Flip
          </button>
        </div>

        {/* Tengah: Tombol Shutter Terakota */}
        <button
          type="button"
          onClick={handleCapture}
          disabled={remainingShots <= 0 || isCapturing || Boolean(cameraError)}
          aria-label="Ambil Foto"
          className="w-[74px] h-[74px] rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] border-4 border-[#F7F4EF] flex items-center justify-center active:scale-95 transition shadow-xl disabled:opacity-35"
        >
          <span className="w-12 h-12 rounded-full border border-white/35 block" />
        </button>

        {/* Kanan: Pintasan Kuma Vault */}
        <button
          type="button"
          onClick={onOpenVault}
          className="px-3.5 h-11 rounded-full bg-[#2B2926] border border-white/10 hover:border-[#B83A2D] flex items-center gap-1.5 text-xs font-mono text-[#F7F4EF] transition"
        >
          <span>Vault</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[#B83A2D] text-[10px] font-bold">
            {shotsTaken}
          </span>
        </button>
      </div>
    </div>
  );
}