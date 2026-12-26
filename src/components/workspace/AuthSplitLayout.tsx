'use client';

import React from 'react';
import Link from 'next/link';
import { BRAND_CONFIG } from '@/lib/kuma-pricing';

interface AuthSplitLayoutProps {
  children: React.ReactNode;
  collageHeadline?: string;
  exposureCounter?: string;
}

export function AuthSplitLayout({
  children,
  collageHeadline = 'Satu acara, banyak sudut pandang.',
  exposureCounter = '14 / 24 EXP',
}: AuthSplitLayoutProps) {
  const handleToggleTheme = () => {
    const root = document.documentElement;
    const isDark = root.getAttribute('data-theme') === 'dark';
    const nextTheme = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', nextTheme);
    try {
      window.localStorage.setItem('kuma_theme', nextTheme);
    } catch {
      // Abaikan jika penyimpanan browser diblokir
    }
  };

  return (
    <div className="min-h-svh grid grid-cols-1 lg:grid-cols-2 bg-[#F7F4EF] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] transition-colors">
      {/* Kolom kiri: kolase polaroid analog (tampil di layar besar) */}
      <aside className="hidden lg:flex relative overflow-hidden bg-[#1A1714] text-[#F5F1EA] flex-col justify-between p-10 xl:p-14 border-r border-[#2E2B26]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(173,93,78,0.28),transparent_48%),radial-gradient(circle_at_80%_80%,rgba(229,199,173,0.12),transparent_45%)] pointer-events-none"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="font-serif italic font-bold text-3xl tracking-tight text-[#F5F1EA] hover:text-[#E5B3A6] transition"
          >
            {BRAND_CONFIG.name}
          </Link>
          <span className="font-mono text-xs tracking-[0.18em] px-3 py-1 rounded-full border border-[#F5F1EA]/20 bg-[#F5F1EA]/5 text-[#E5DDD2]">
            {exposureCounter}
          </span>
        </div>

        {/* Kolase 3 kartu polaroid */}
        <div className="relative z-10 my-auto py-8 flex items-center justify-center">
          <div className="relative w-full max-w-[420px] h-[360px]">
            {/* Polaroid belakang kiri */}
            <div className="absolute left-0 top-10 w-44 -rotate-9 rounded-md bg-[#FAF7F2] p-2.5 pb-6 shadow-2xl border border-[#E5DEC9]">
              <div className="aspect-[3/4] rounded-[3px] overflow-hidden bg-[#3B2E29]">
                <svg viewBox="0 0 180 240" className="w-full h-full object-cover" aria-hidden="true">
                  <defs>
                    <linearGradient id="kumaAuthSky1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#D7BFA8" />
                      <stop offset="100%" stopColor="#5C3D34" />
                    </linearGradient>
                  </defs>
                  <rect width="180" height="240" fill="url(#kumaAuthSky1)" />
                  <circle cx="90" cy="90" r="38" fill="#FFF3E1" opacity="0.55" />
                  <path d="M0 165 Q60 148 120 162 T180 155 L180 240 L0 240 Z" fill="#3B2923" />
                </svg>
              </div>
              <p className="mt-2.5 font-serif italic text-xs text-[#2A2622] text-center">
                Sore sebelum akad
              </p>
            </div>

            {/* Polaroid belakang kanan */}
            <div className="absolute right-0 top-14 w-44 rotate-8 rounded-md bg-[#FAF7F2] p-2.5 pb-6 shadow-2xl border border-[#E5DEC9]">
              <div className="aspect-[3/4] rounded-[3px] overflow-hidden bg-[#2D2A26]">
                <svg viewBox="0 0 180 240" className="w-full h-full object-cover" aria-hidden="true">
                  <defs>
                    <linearGradient id="kumaAuthSky2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9E978D" />
                      <stop offset="100%" stopColor="#26231F" />
                    </linearGradient>
                  </defs>
                  <rect width="180" height="240" fill="url(#kumaAuthSky2)" />
                  <circle cx="52" cy="70" r="14" fill="#F5F1EA" opacity="0.5" />
                  <circle cx="128" cy="92" r="20" fill="#F5F1EA" opacity="0.32" />
                  <circle cx="95" cy="118" r="9" fill="#F5F1EA" opacity="0.4" />
                  <path d="M0 180 Q90 160 180 176 L180 240 L0 240 Z" fill="#1C1A17" />
                </svg>
              </div>
              <p className="mt-2.5 font-mono text-[11px] text-[#2A2622] text-center tracking-wide">
                Meja sahabat · 20:14
              </p>
            </div>

            {/* Polaroid utama depan */}
            <div className="absolute left-1/2 -translate-x-1/2 top-2 w-56 rotate-2 rounded-md bg-[#FAF7F2] p-3 pb-7 shadow-[0_28px_60px_-14px_rgba(0,0,0,0.6)] border border-[#E5DEC9]">
              <div className="aspect-[3/4] rounded-[3px] overflow-hidden bg-[#2D2621]">
                <svg viewBox="0 0 220 293" className="w-full h-full object-cover" aria-hidden="true">
                  <defs>
                    <linearGradient id="kumaAuthSky3" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E9CBB1" />
                      <stop offset="55%" stopColor="#C47E66" />
                      <stop offset="100%" stopColor="#432C25" />
                    </linearGradient>
                    <radialGradient id="kumaAuthGlow" cx="50%" cy="32%" r="50%">
                      <stop offset="0%" stopColor="#FFF6E8" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#FFF6E8" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="220" height="293" fill="url(#kumaAuthSky3)" />
                  <circle cx="110" cy="100" r="88" fill="url(#kumaAuthGlow)" />
                  <circle cx="52" cy="74" r="10" fill="#FFF3DF" opacity="0.45" />
                  <circle cx="170" cy="88" r="14" fill="#FFF3DF" opacity="0.35" />
                  <circle cx="92" cy="150" r="14" fill="#2A1F1B" />
                  <circle cx="128" cy="156" r="13" fill="#2A1F1B" />
                  <path d="M68 258 C70 202 80 172 92 172 C104 172 110 190 110 190 C110 190 118 176 128 176 C142 176 150 206 152 258 Z" fill="#2A1F1B" />
                  <path d="M0 220 Q70 206 140 218 T220 212 L220 293 L0 293 Z" fill="#261B17" opacity="0.88" />
                </svg>
              </div>
              <div className="mt-3 text-center space-y-0.5">
                <p className="font-serif text-base font-bold text-[#141311]">
                  Raka &amp; Nadya
                </p>
                <p className="font-mono text-[11px] text-[#57534E] tracking-wider">
                  24 EXP · Galeri Bersama
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-3 max-w-md">
          <h2 className="font-serif text-3xl xl:text-4xl font-bold leading-tight text-[#F5F1EA]">
            {collageHeadline}
          </h2>
          <p className="text-sm text-[#C7BFB4] leading-relaxed">
            Tamu cukup scan QR dan langsung memotret tanpa perlu install aplikasi atau buat akun.
          </p>
        </div>
      </aside>

      {/* Kolom kanan: form autentikasi */}
      <div className="flex flex-col justify-between px-5 sm:px-8 lg:px-12 py-6">
        <header className="w-full max-w-[440px] mx-auto flex items-center justify-between gap-3">
          <Link
            href="/"
            className="lg:hidden font-serif italic font-bold text-2xl tracking-tight text-[#141311] dark:text-[#F5F1EA]"
          >
            {BRAND_CONFIG.name}
          </Link>

          <Link
            href="/"
            className="hidden lg:inline-flex items-center text-sm font-medium text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA] transition"
          >
            ← Kembali ke beranda
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="lg:hidden text-sm font-medium text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA] px-2"
            >
              Beranda
            </Link>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Ganti tema terang atau gelap"
              className="w-10 h-10 rounded-full border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] hover:border-[#AD5D4E] text-[#141311] dark:text-[#F5F1EA] flex items-center justify-center transition cursor-pointer"
            >
              <svg
                aria-hidden="true"
                className="w-4 h-4 dark:hidden"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <svg
                aria-hidden="true"
                className="w-4 h-4 hidden dark:block"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            </button>
          </div>
        </header>

        <main className="w-full max-w-[440px] mx-auto my-auto py-8 sm:py-10">
          {children}
        </main>

        <footer className="w-full max-w-[440px] mx-auto text-xs text-[#78716C] dark:text-[#9E978D] text-center lg:text-left pb-1">
          Sesi terenkripsi &amp; mendukung autentikasi dua langkah (2FA) · {BRAND_CONFIG.copyright}
        </footer>
      </div>
    </div>
  );
}