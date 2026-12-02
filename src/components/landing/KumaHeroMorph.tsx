'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { KumaLogo } from '@/components/KumaLogo';

export function KumaHeroMorph() {
  const [morphed, setMorphed] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setMorphed(true), 1100);
    return () => clearTimeout(timer);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx, y: ny });
  };

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative min-h-[100svh] flex flex-col justify-between overflow-hidden bg-[#EFECE6] text-[#1C1B19] pt-20 pb-8 px-5 sm:px-10 select-none"
    >
      {/* Editorial Warm Scenic Backdrop + Soft Mist Gradient */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=80"
          alt=""
          className="w-full h-full object-cover object-center opacity-[0.22] scale-105 filter sepia-[0.25] contrast-[0.95]"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#F7F4EF]/90 via-[#F7F4EF]/75 to-[#E8E1D5]/95" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#F7F4EF] to-transparent" />
      </div>

      {/* MAIN ASYMMETRIC EDITORIAL GRID */}
      <div className="relative z-10 max-w-7xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center py-6">
        {/* LEFT COLUMN (Cols 1-5): 3-Phone Cascading Fan dengan Foto Momen Nyata */}
        <div
          className="lg:col-span-5 relative h-[360px] sm:h-[440px] flex items-center justify-center lg:justify-start"
          style={{ perspective: '1200px' }}
        >
          {/* Phone 1 (Belakang Kiri - Horizontal Cover Event) */}
          <div
            style={{
              transform: `translate3d(${-18 + tilt.x * -10}px, ${118 + tilt.y * 8}px, 0px) rotateZ(-62deg)`,
            }}
            className="absolute left-4 sm:left-6 w-[165px] sm:w-[190px] aspect-[9/19] rounded-[30px] bg-[#1C1B19] p-2 shadow-[0_25px_50px_-12px_rgba(28,27,25,0.4)] border border-white/15 transition-transform duration-300 ease-out"
          >
            <div className="w-full h-full rounded-[23px] bg-[#F7F4EF] overflow-hidden flex flex-col items-center justify-center p-3 text-center">
              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#A03E2D] shadow-md mb-2">
                <img
                  src="https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=400&q=80"
                  alt="Wedding Couple"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="font-mono text-[7px] tracking-widest uppercase text-[#A03E2D] font-bold">
                OUR WEDDING DAY
              </span>
              <p className="font-serif text-sm font-bold text-[#1C1B19] mt-0.5">
                Raka &amp; Nadya
              </p>
              <span className="mt-2 px-3 py-1 rounded-full bg-[#1C1B19] text-[#F7F4EF] font-mono text-[7px]">
                BUKA KAMERA →
              </span>
            </div>
          </div>

          {/* Phone 2 (Tengah - Kuma Vault Masonry Gallery) */}
          <div
            style={{
              transform: `translate3d(${42 + tilt.x * -16}px, ${10 + tilt.y * -10}px, 30px) rotateZ(-28deg)`,
            }}
            className="absolute left-12 sm:left-16 w-[172px] sm:w-[198px] aspect-[9/19] rounded-[30px] bg-[#1C1B19] p-2 shadow-[0_28px_55px_-14px_rgba(28,27,25,0.45)] border border-white/15 transition-transform duration-300 ease-out z-10"
          >
            <div className="w-full h-full rounded-[23px] bg-[#F7F4EF] overflow-hidden flex flex-col p-2.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#DFD9CE]">
                <span className="font-serif font-bold text-[11px] text-[#1C1B19]">
                  Kuma Vault
                </span>
                <span className="font-mono text-[7px] px-1.5 py-0.5 rounded-full bg-[#A03E2D] text-white">
                  148 FOTO
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 my-2 flex-1 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
                <img
                  src="https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
                <img
                  src="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
                <img
                  src="https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
              <div className="py-1 rounded-lg bg-[#1C1B19] text-[#F7F4EF] text-center font-mono text-[7px]">
                UNDUH SEMUA HD
              </div>
            </div>
          </div>

          {/* Phone 3 (Depan Tegak - Live Disposable Viewfinder) */}
          <div
            style={{
              transform: `translate3d(${126 + tilt.x * -22}px, ${-28 + tilt.y * -14}px, 60px) rotateZ(0deg)`,
            }}
            className="absolute left-20 sm:left-28 w-[184px] sm:w-[212px] aspect-[9/19.2] rounded-[34px] bg-[#161513] p-2.5 shadow-[0_35px_70px_-15px_rgba(28,27,25,0.55)] border border-white/20 transition-transform duration-300 ease-out z-20"
          >
            <div className="w-full h-full rounded-[26px] bg-[#161513] text-[#F7F4EF] flex flex-col justify-between p-2.5 overflow-hidden">
              {/* Dynamic Island & Status */}
              <div className="flex flex-col items-center gap-1 pt-0.5">
                <div className="w-14 h-3 rounded-full bg-black border border-white/10" />
                <div className="w-full flex items-center justify-between px-1 font-mono text-[7px] text-[#A8A29E]">
                  <span>Raka &amp; Nadya</span>
                  <span className="text-amber-300 font-bold">19/24 EXP</span>
                </div>
              </div>

              {/* Viewfinder Live Photo */}
              <div className="relative my-1.5 flex-1 rounded-2xl overflow-hidden border border-white/15">
                <img
                  src="https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=500&q=80"
                  alt="Candid Wedding Toast"
                  className="w-full h-full object-cover contrast-[1.06] saturate-[1.1]"
                />
                {/* Viewfinder Crosshair */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-12 h-12 rounded-full border border-white/45 flex items-center justify-center">
                    <div className="w-1 h-1 rounded-full bg-[#A03E2D]" />
                  </div>
                </div>
                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-sm font-mono text-[7px] text-amber-200">
                  GINGER 400 · FLASH AUTO
                </span>
              </div>

              {/* Camera Controls */}
              <div className="pt-1 pb-0.5 flex items-center justify-between px-2">
                <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center font-mono text-[8px]">
                  24
                </span>
                <span className="w-10 h-10 rounded-full bg-[#A03E2D] ring-2 ring-[#F7F4EF] shadow-lg" />
                <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center font-mono text-[8px]">
                  ⚡
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (Cols 6-12): Viewfinder Logo Morph + Editorial Copy & CTA */}
        <div className="lg:col-span-7 flex flex-col items-center lg:items-end text-center lg:text-right space-y-8 lg:pl-10">
          {/* Viewfinder Frame dengan Morphing Cat-Camera -> Logo SVG kuma. */}
          <div
            onClick={() => setMorphed((prev) => !prev)}
            title="Klik untuk animasi logo"
            className="relative w-full max-w-md h-44 sm:h-52 flex items-center justify-center cursor-pointer lg:mr-6"
          >
            {/* 4 Corner Viewfinder Crop Marks */}
            <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#1C1B19]/45" />
            <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#1C1B19]/45" />
            <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#1C1B19]/45" />
            <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#1C1B19]/45" />

            {/* State 1: Cat-Ear Disposable Camera Icon */}
            <div
              className={`transition-all duration-700 ease-out flex flex-col items-center ${
                morphed
                  ? 'opacity-0 scale-50 -rotate-6 pointer-events-none absolute'
                  : 'opacity-100 scale-100 rotate-0'
              }`}
            >
              <div className="w-24 h-24 rounded-[28px] bg-[#24231e] text-[#F7F4EF] shadow-xl flex items-center justify-center border-2 border-[#A03E2D]/50">
                <svg viewBox="0 0 120 120" className="w-16 h-16" fill="none">
                  <path
                    d="M28 42 L34 20 L50 36 Z"
                    fill="#A03E2D"
                    stroke="#F7F4EF"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M92 42 L86 20 L70 36 Z"
                    fill="#A03E2D"
                    stroke="#F7F4EF"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <rect
                    x="18"
                    y="38"
                    width="84"
                    height="56"
                    rx="14"
                    fill="#2E2C27"
                    stroke="#F7F4EF"
                    strokeWidth="3"
                  />
                  <circle cx="60" cy="66" r="18" stroke="#F7F4EF" strokeWidth="3" />
                  <circle cx="60" cy="66" r="9" fill="#A03E2D" />
                  <rect x="82" y="46" width="12" height="7" rx="2" fill="#F7F4EF" />
                </svg>
              </div>
              <span className="mt-2 font-mono text-[9px] tracking-[0.25em] text-[#57534E]">
                SHUTTER READY
              </span>
            </div>

            {/* State 2: Official kuma. SVG Wordmark */}
            <div
              className={`transition-all duration-700 ease-out ${
                morphed
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-125 translate-y-3 pointer-events-none'
              }`}
            >
              <KumaLogo className="h-24 sm:h-32 w-auto drop-shadow-[0_10px_25px_rgba(36,35,30,0.1)]" />
            </div>
          </div>

          {/* Editorial Headline & Copy (Rata Kanan di Desktop) */}
          <div className="max-w-lg space-y-4">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#57534E]">
              <span>24 EXPOSURES · ANALOG SOUL</span>
              <span className="w-2 h-2 bg-[#A03E2D] inline-block" />
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-[#1C1B19]">
              Lihat serunya acaramu, dari mata para tamu.
            </h1>

            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              <strong className="text-[#1C1B19]">kuma.</strong> adalah digital disposable
              camera untuk pernikahan dan perayaan intim. Tamu cukup scan QR di meja tanpa
              install aplikasi, memotret dengan jatah 24 ekspose, dan semua momen terkumpul
              hangat dalam <strong className="text-[#1C1B19]">Kuma Vault</strong>.
            </p>
          </div>

          {/* Primary CTA + Micro-Copy + Social Proof Badge */}
          <div className="flex flex-col items-center lg:items-end space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3">
              <a
                href="#cara-kerja"
                className="px-6 py-3.5 rounded-full bg-[#F7F4EF]/90 hover:bg-white border border-[#DFD9CE] text-[#1C1B19] font-semibold text-xs sm:text-sm transition"
              >
                Lihat Cara Kerja
              </a>
              <Link
                href="/create"
                className="px-7 py-3.5 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#F7F4EF] font-semibold text-xs sm:text-sm transition shadow-lg"
              >
                Coba Gratis →
              </Link>
            </div>

            <p className="font-mono text-[11px] text-[#57534E]">
              Mulai dari Rp 49.000 · Gratis untuk 5 tamu pertama
            </p>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7F4EF]/95 border border-[#DFD9CE] shadow-sm font-mono text-[10px] text-[#57534E]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              <span>
                <strong className="text-[#1C1B19]">100+ acara</strong> &amp; ribuan momen
                candid tersimpan rapi
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Cue */}
      <div className="relative z-10 flex flex-col items-center gap-1 text-[#57534E] pt-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.25em]">
          Scroll ke bawah
        </span>
        <span className="text-xs text-[#A03E2D] animate-bounce">⌄</span>
      </div>
    </section>
  );
}