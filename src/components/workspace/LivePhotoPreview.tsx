'use client';

import React from 'react';
import { BRAND_CONFIG } from '@/lib/kuma-pricing';

export type FilterPresetId =
  | 'classic-warm'
  | 'golden-hour'
  | 'nostalgia-sepia'
  | 'mono-film'
  | 'soft-pastel'
  | 'cinema-cool'
  | 'vivid-retro'
  | 'faded-paper'
  | 'night-flash';

export interface FilterPresetOption {
  id: FilterPresetId;
  label: string;
  cssFilter: string;
}

export const KUMA_FILTER_PRESETS: FilterPresetOption[] = [
  { id: 'classic-warm', label: 'Klasik Hangat', cssFilter: 'contrast(1.04) saturate(1.06) sepia(0.1)' },
  { id: 'golden-hour', label: 'Sore Emas', cssFilter: 'contrast(1.06) saturate(1.22) sepia(0.22) brightness(1.03)' },
  { id: 'nostalgia-sepia', label: 'Nostalgia', cssFilter: 'sepia(0.45) contrast(0.96) brightness(1.02)' },
  { id: 'mono-film', label: 'Hitam Putih', cssFilter: 'grayscale(1) contrast(1.15) brightness(1.02)' },
  { id: 'soft-pastel', label: 'Pastel Lembut', cssFilter: 'contrast(0.9) saturate(0.85) brightness(1.08)' },
  { id: 'cinema-cool', label: 'Sinema Sejuk', cssFilter: 'contrast(1.08) saturate(0.92) hue-rotate(-8deg)' },
  { id: 'vivid-retro', label: 'Retro Cerah', cssFilter: 'contrast(1.12) saturate(1.32) sepia(0.08)' },
  { id: 'faded-paper', label: 'Kertas Pudar', cssFilter: 'contrast(0.86) brightness(1.06) sepia(0.18) saturate(0.82)' },
  { id: 'night-flash', label: 'Flash Malam', cssFilter: 'contrast(1.2) brightness(0.95) saturate(1.1)' },
];

export type CaptionFontId =
  | 'classic-serif'
  | 'editorial-italic'
  | 'clean-sans'
  | 'modern-grotesk'
  | 'typewriter'
  | 'soft-serif'
  | 'condensed-bold'
  | 'wide-caps'
  | 'romantic-script'
  | 'hand-note'
  | 'minimal-mono'
  | 'vintage-title';

export interface CaptionFontOption {
  id: CaptionFontId;
  label: string;
  fontFamily: string;
  italic?: boolean;
  uppercase?: boolean;
  letterSpacing?: string;
}

export const KUMA_CAPTION_FONTS: CaptionFontOption[] = [
  { id: 'classic-serif', label: 'Serif Klasik', fontFamily: 'Georgia, "Times New Roman", serif' },
  { id: 'editorial-italic', label: 'Editorial Miring', fontFamily: 'Georgia, "Times New Roman", serif', italic: true },
  { id: 'clean-sans', label: 'Sans Bersih', fontFamily: 'system-ui, -apple-system, sans-serif' },
  { id: 'modern-grotesk', label: 'Grotesk Modern', fontFamily: '"Trebuchet MS", system-ui, sans-serif', letterSpacing: '0.02em' },
  { id: 'typewriter', label: 'Mesin Tik', fontFamily: '"Courier New", Courier, monospace' },
  { id: 'soft-serif', label: 'Serif Lembut', fontFamily: '"Palatino Linotype", Palatino, Georgia, serif' },
  { id: 'condensed-bold', label: 'Tegas Ringkas', fontFamily: 'system-ui, sans-serif', uppercase: true, letterSpacing: '0.12em' },
  { id: 'wide-caps', label: 'Kapital Lega', fontFamily: 'system-ui, sans-serif', uppercase: true, letterSpacing: '0.22em' },
  { id: 'romantic-script', label: 'Tulis Elegan', fontFamily: '"Brush Script MT", "Segoe Script", cursive', italic: true },
  { id: 'hand-note', label: 'Catatan Tangan', fontFamily: '"Comic Sans MS", "Bradley Hand", cursive' },
  { id: 'minimal-mono', label: 'Mono Tanggal', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', letterSpacing: '0.08em' },
  { id: 'vintage-title', label: 'Judul Vintage', fontFamily: '"Times New Roman", Georgia, serif', uppercase: true, letterSpacing: '0.16em' },
];

export interface LivePhotoPreviewProps {
  frameStyle?: 'polaroid' | 'frameless';
  preset?: FilterPresetId;
  captionText?: string;
  eventDateLabel?: string;
  fontId?: CaptionFontId;
  textColor?: string;
  showWatermark?: boolean;
  logoUrl?: string | null;
  sampleImageUrl?: string | null;
  className?: string;
}

export function LivePhotoPreview({
  frameStyle = 'polaroid',
  preset = 'classic-warm',
  captionText = 'Raka & Nadya',
  eventDateLabel = '18 Mei 2027',
  fontId = 'classic-serif',
  textColor,
  showWatermark = true,
  logoUrl = null,
  sampleImageUrl = null,
  className = '',
}: LivePhotoPreviewProps) {
  const activeFilter =
    KUMA_FILTER_PRESETS.find((item) => item.id === preset) ?? KUMA_FILTER_PRESETS[0];
  const activeFont =
    KUMA_CAPTION_FONTS.find((item) => item.id === fontId) ?? KUMA_CAPTION_FONTS[0];

  const isPolaroid = frameStyle === 'polaroid';
  const resolvedTextColor = textColor || (isPolaroid ? '#141311' : '#FAF7F2');

  const photoContent = (
    <div
      className="relative w-full h-full overflow-hidden bg-[#2D2621]"
      style={{ filter: activeFilter.cssFilter }}
    >
      {sampleImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={sampleImageUrl}
          alt={captionText || 'Pratinjau foto'}
          className="w-full h-full object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 360 480"
          className="w-full h-full object-cover"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="kumaWarmSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E5C7AD" />
              <stop offset="52%" stopColor="#C98A70" />
              <stop offset="100%" stopColor="#4E3831" />
            </linearGradient>
            <radialGradient id="kumaBokeh" cx="50%" cy="34%" r="48%">
              <stop offset="0%" stopColor="#FFF5E6" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#FFF5E6" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="480" fill="url(#kumaWarmSky)" />
          <circle cx="180" cy="165" r="140" fill="url(#kumaBokeh)" />
          <circle cx="88" cy="122" r="16" fill="#FFF3DF" opacity="0.45" />
          <circle cx="272" cy="148" r="22" fill="#FFF3DF" opacity="0.35" />
          <circle cx="235" cy="96" r="10" fill="#FFF3DF" opacity="0.5" />
          <path d="M0 355 Q90 322 180 348 T360 338 L360 480 L0 480 Z" fill="#3C2A24" />
          <path d="M132 340 C132 280 165 256 180 256 C195 256 228 280 228 340 L228 480 L132 480 Z" fill="#2A1F1B" opacity="0.32" />
          <circle cx="152" cy="245" r="20" fill="#2A1F1B" />
          <circle cx="204" cy="252" r="18" fill="#2A1F1B" />
          <path d="M116 410 C118 320 132 272 152 272 C170 272 180 302 180 302 C180 302 192 278 206 278 C226 278 242 325 244 410 Z" fill="#2A1F1B" />
          <rect x="0" y="0" width="360" height="480" fill="#241B16" opacity="0.06" />
        </svg>
      )}
    </div>
  );

  const captionBlock = (
    <div
      className="flex flex-col items-center justify-center text-center gap-1 px-3"
      style={{ color: resolvedTextColor }}
    >
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt="Logo acara"
          className="h-6 w-auto object-contain mb-0.5"
        />
      )}
      <p
        className="text-lg leading-tight font-semibold max-w-full truncate"
        style={{
          fontFamily: activeFont.fontFamily,
          fontStyle: activeFont.italic ? 'italic' : 'normal',
          textTransform: activeFont.uppercase ? 'uppercase' : 'none',
          letterSpacing: activeFont.letterSpacing ?? 'normal',
        }}
      >
        {captionText || 'Nama Acara'}
      </p>
      {eventDateLabel && (
        <p className="font-mono text-[11px] opacity-75 tracking-wider">
          {eventDateLabel}
        </p>
      )}
      {showWatermark && (
        <p className="font-serif italic text-[11px] opacity-55 mt-0.5">
          {BRAND_CONFIG.name}
        </p>
      )}
    </div>
  );

  if (isPolaroid) {
    return (
      <div
        className={`w-full max-w-[270px] mx-auto rounded-lg bg-[#FAF7F2] border border-[#E5DEC9] shadow-[0_18px_40px_-14px_rgba(20,19,17,0.3)] p-3 pb-6 flex flex-col gap-4 ${className}`}
      >
        <div className="w-full aspect-[3/4] rounded-[4px] overflow-hidden bg-[#2D2621]">
          {photoContent}
        </div>
        {captionBlock}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full max-w-[270px] mx-auto aspect-[2/3] rounded-2xl overflow-hidden border border-[#E5DEC9]/60 dark:border-[#322F29] shadow-[0_18px_40px_-14px_rgba(20,19,17,0.35)] ${className}`}
    >
      {photoContent}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 via-black/30 to-transparent pointer-events-none"
      />
      <div className="absolute inset-x-0 bottom-5">{captionBlock}</div>
    </div>
  );
}