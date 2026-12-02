'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { KumaLogo } from '@/components/KumaLogo';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

interface StepItem {
  id: number;
  stepLabel: string;
  tabTitle: string;
  headline: string;
  description: string;
  highlight: string;
  visual: 'setup' | 'qr' | 'camera' | 'vault';
}

const STEPS: StepItem[] = [
  {
    id: 0,
    stepLabel: 'Langkah 1 dari 4',
    tabTitle: '1. Bikin Room',
    headline: 'Siapin ruang acaramu dalam 2 menit.',
    description:
      'Cukup isi nama acara, pilih jatah 24 foto per tamu, dan tentukan jam kapan semua hasil fotonya boleh dibuka bareng-bareng.',
    highlight: 'Gratis buat dicoba untuk 5 tamu pertama sebelum hari H.',
    visual: 'setup',
  },
  {
    id: 1,
    stepLabel: 'Langkah 2 dari 4',
    tabTitle: '2. Pajang QR',
    headline: 'Taruh kartu QR di meja tamu.',
    description:
      'Tinggal cetak desain kartu meja yang udah langsung jadi. Tamu tinggal arahkan kamera HP-nya—nggak perlu repot download aplikasi atau bikin akun.',
    highlight: 'Bisa juga kirim link-nya langsung ke grup WhatsApp tamu.',
    visual: 'qr',
  },
  {
    id: 2,
    stepLabel: 'Langkah 3 dari 4',
    tabTitle: '3. Jepret Seru',
    headline: 'Tamu bebas motret momen candid.',
    description:
      'HP tamu langsung berubah jadi kamera disposable klasik. Nggak ada tombol hapus atau preview ribet, jadi tiap jepretan terasa jujur dan seru.',
    highlight: 'Hasil fotonya otomatis punya nuansa film hangat khas kuma.',
    visual: 'camera',
  },
  {
    id: 3,
    stepLabel: 'Langkah 4 dari 4',
    tabTitle: '4. Buka Bareng',
    headline: 'Buka semua kenangan di Kuma Vault.',
    description:
      'Begitu jam bukanya tiba, ratusan foto dari sudut pandang para tamu terbuka serentak dalam satu galeri rapi yang bisa langsung kamu download.',
    highlight: 'Kelihatan juga siapa tamu yang motret di tiap fotonya.',
    visual: 'vault',
  },
];

export default function CaraKerjaPage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = STEPS[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : prev));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev < STEPS.length - 1 ? prev + 1 : prev));
  };

  return (
    <div
      className={`${jakarta.className} min-h-[100svh] bg-[#F5F1EA] text-[#24231e] flex flex-col justify-between selection:bg-[#A03E2D] selection:text-[#FAF7F2]`}
    >
      {/* MINIMALIST TOP BAR */}
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-3 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 group">
          <KumaLogo className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-[1.03]" />
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs sm:text-sm font-medium text-[#6B665E] hover:text-[#24231e] transition px-2 py-1"
          >
            ← Beranda
          </Link>
          <Link
            href="/create"
            className="px-5 py-2.5 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition shadow-sm"
          >
            Coba Gratis
          </Link>
        </div>
      </header>

      {/* STATIC CENTER STAGE (Borderless Floating Object + Clean Copy) */}
      <main className="w-full max-w-5xl mx-auto px-5 sm:px-8 my-auto py-6 sm:py-8 flex flex-col gap-8 sm:gap-10">
        {/* TOP STEP SELECTOR PILLS (1 - 2 - 3 - 4) */}
        <div className="flex items-center justify-between sm:justify-start gap-2 overflow-x-auto pb-1 no-scrollbar">
          {STEPS.map((step, idx) => {
            const isActive = idx === activeIndex;
            const isPassed = idx < activeIndex;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`shrink-0 px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'bg-[#24231e] text-[#FAF7F2] shadow-md scale-[1.02]'
                    : isPassed
                    ? 'bg-[#E5DEC9] text-[#24231e] hover:bg-[#DBD2BA]'
                    : 'bg-[#FAF7F2] text-[#6B665E] border border-[#E4DDD0] hover:text-[#24231e]'
                }`}
              >
                {step.tabTitle}
              </button>
            );
          })}
        </div>

        {/* BORDERLESS TWO-COLUMN STAGE: FLOATING OBJECT LEFT + COPY RIGHT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* LEFT COLUMN: FREE-FLOATING MOCKUP OBJECT (Zero Box, Zero Clipping) */}
          <div className="lg:col-span-6 relative flex items-center justify-center min-h-[340px] sm:min-h-[420px]">
            {/* Soft Warm Ambient Glow behind Floating Object */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-[#E3D8C6]/75 blur-3xl"
            />

            {/* PREVIEW 01: SETUP EVENT */}
            {current.visual === 'setup' && (
              <div
                key="vis-setup"
                className="relative z-10 w-full max-w-[330px] sm:max-w-[350px] rounded-[28px] bg-[#FAF7F2] border border-[#DFD9CE] p-6 shadow-[0_28px_60px_-15px_rgba(36,35,30,0.16)] space-y-5 animate-[floatIn_0.4s_cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="flex items-center justify-between">
                  <KumaLogo className="h-5 w-auto" />
                  <span className="px-3 py-1 rounded-full bg-[#A03E2D]/10 text-[#A03E2D] text-xs font-bold">
                    2 Menit Jadi
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-[#F5F1EA]">
                    <p className="text-[11px] text-[#78716C] font-medium">
                      Nama Acara
                    </p>
                    <p className="text-base font-bold text-[#24231e] mt-0.5">
                      The Wedding of Raka &amp; Nadya
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-2xl bg-[#24231e] text-[#FAF7F2] text-center">
                      <p className="text-[10px] text-[#D6D3D1]">Jatah Tamu</p>
                      <p className="text-xs sm:text-sm font-bold mt-0.5">
                        24 Foto / Orang
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#F5F1EA] text-[#24231e] text-center">
                      <p className="text-[10px] text-[#78716C]">Galeri Dibuka</p>
                      <p className="text-xs sm:text-sm font-bold mt-0.5">
                        Besok · 19.00
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PREVIEW 02: KARTU MEJA QR */}
            {current.visual === 'qr' && (
              <div
                key="vis-qr"
                className="relative z-10 w-[235px] sm:w-[260px] rounded-[26px] bg-[#E4D4C0] border border-[#CEBCA4] p-6 shadow-[0_30px_60px_-15px_rgba(36,35,30,0.22)] text-center rotate-2 animate-[floatIn_0.4s_cubic-bezier(0.22,1,0.36,1)]"
              >
                <p className="text-[10px] font-bold tracking-widest uppercase text-[#6B665E]">
                  SCAN &amp; JEPRET
                </p>
                <h4 className="text-xl font-extrabold text-[#24231e] mt-1">
                  Raka &amp; Nadya
                </h4>
                <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
                  Arahkan kamera HP ke QR ini, langsung bisa motret tanpa aplikasi!
                </p>

                <div className="my-4 mx-auto w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-[#FAF7F2] p-3 shadow-inner flex items-center justify-center">
                  <div className="w-full h-full grid grid-cols-5 gap-1">
                    {Array.from({ length: 25 }).map((_, qIdx) => (
                      <span
                        key={qIdx}
                        className={`rounded-[2px] ${
                          [
                            0, 1, 2, 4, 5, 7, 10, 12, 13, 15, 16, 18, 20, 21, 23, 24,
                          ].includes(qIdx)
                            ? 'bg-[#24231e]'
                            : 'bg-transparent'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <KumaLogo className="h-4 w-auto mx-auto" />
              </div>
            )}

            {/* PREVIEW 03: DISPOSABLE CAMERA PHONE (Utuh 100%, Tidak Kepotong) */}
            {current.visual === 'camera' && (
              <div
                key="vis-cam"
                className="relative z-10 w-[205px] sm:w-[225px] aspect-[9/19] rounded-[36px] bg-[#161513] p-3 shadow-[0_34px_70px_-15px_rgba(22,21,19,0.45)] border border-white/15 flex flex-col justify-between text-[#FAF7F2] animate-[floatIn_0.4s_cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <div className="w-14 h-3 rounded-full bg-black border border-white/10" />
                  <div className="w-full flex items-center justify-between px-1.5 text-[9px] font-semibold text-[#A8A29E]">
                    <span>Raka &amp; Nadya</span>
                    <span className="text-amber-300 font-bold">18/24</span>
                  </div>
                </div>

                <div className="relative my-2 flex-1 rounded-2xl overflow-hidden border border-white/10">
                  <img
                    src="https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=500&q=80"
                    alt="Momen Candid Tamu"
                    className="w-full h-full object-cover contrast-[1.06] saturate-[1.08]"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-12 h-12 rounded-full border border-white/60 flex items-center justify-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#A03E2D]" />
                    </div>
                  </div>
                </div>

                <div className="pb-1 pt-0.5 flex items-center justify-between px-2.5">
                  <span className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center text-[10px] font-bold">
                    18
                  </span>
                  <span className="w-11 h-11 rounded-full bg-[#A03E2D] ring-2 ring-[#FAF7F2] shadow-lg" />
                  <span className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center text-xs text-amber-400">
                    ⚡
                  </span>
                </div>
              </div>
            )}

            {/* PREVIEW 04: KUMA VAULT GALLERY */}
            {current.visual === 'vault' && (
              <div
                key="vis-vault"
                className="relative z-10 w-full max-w-[340px] sm:max-w-[360px] rounded-[28px] bg-[#FAF7F2] border border-[#DFD9CE] p-5 shadow-[0_28px_60px_-15px_rgba(36,35,30,0.16)] space-y-4 animate-[floatIn_0.4s_cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-[#A03E2D]">
                      GALERI TERBUKA
                    </p>
                    <p className="text-base font-extrabold text-[#24231e]">
                      184 Momen Tamu
                    </p>
                  </div>
                  <span className="px-3.5 py-2 rounded-full bg-[#24231e] text-[#FAF7F2] text-xs font-bold">
                    Unduh Semua ↓
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <img
                    src="https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=300&q=80"
                    alt=""
                    className="aspect-square w-full object-cover rounded-xl"
                  />
                  <img
                    src="https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=300&q=80"
                    alt=""
                    className="aspect-square w-full object-cover rounded-xl"
                  />
                  <img
                    src="https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=300&q=80"
                    alt=""
                    className="aspect-square w-full object-cover rounded-xl"
                  />
                  <img
                    src="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=300&q=80"
                    alt=""
                    className="aspect-square w-full object-cover rounded-xl"
                  />
                  <img
                    src="https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=300&q=80"
                    alt=""
                    className="aspect-square w-full object-cover rounded-xl"
                  />
                  <div className="aspect-square rounded-xl bg-[#EFECE6] flex flex-col items-center justify-center text-center p-1">
                    <span className="text-sm font-extrabold text-[#24231e]">
                      +179
                    </span>
                    <span className="text-[10px] font-medium text-[#6B665E]">
                      Foto lain
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: SIMPLE, FRIENDLY, HUMAN COPY */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#A03E2D]/10 text-[#A03E2D] text-xs font-bold">
                  {current.stepLabel}
                </span>

                {/* Step Progress Dots */}
                <div className="flex items-center gap-1.5">
                  {STEPS.map((s) => (
                    <span
                      key={s.id}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        s.id === activeIndex
                          ? 'w-6 bg-[#A03E2D]'
                          : 'w-1.5 bg-[#24231e]/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#24231e] leading-[1.15]">
                {current.headline}
              </h1>

              <p className="text-base sm:text-lg text-[#57534E] leading-relaxed font-normal">
                {current.description}
              </p>

              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] flex items-center gap-3 shadow-xs">
                <span className="w-6 h-6 rounded-full bg-[#A03E2D] text-[#FAF7F2] flex items-center justify-center text-xs font-bold shrink-0">
                  ✦
                </span>
                <p className="text-xs sm:text-sm font-medium text-[#24231e]">
                  {current.highlight}
                </p>
              </div>
            </div>

            {/* STEP NAVIGATION CONTROLS */}
            <div className="pt-3 flex items-center justify-between gap-3 border-t border-[#E5DEC9]">
              <button
                type="button"
                onClick={handlePrev}
                disabled={activeIndex === 0}
                className="px-5 py-3 rounded-full bg-[#FAF7F2] border border-[#DFD9CE] text-xs sm:text-sm font-semibold text-[#24231e] hover:bg-[#EAE3D5] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
              >
                ← Sebelumnya
              </button>

              {activeIndex < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-6 py-3 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition shadow-md cursor-pointer"
                >
                  Lanjut ke Langkah {activeIndex + 2} →
                </button>
              ) : (
                <Link
                  href="/create"
                  className="px-6 py-3 rounded-full bg-[#A03E2D] hover:bg-[#8c3425] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition shadow-md"
                >
                  Cobain Gratis Sekarang →
                </Link>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* SUBTLE FOOTER NOTE */}
      <footer className="w-full max-w-5xl mx-auto px-5 sm:px-8 pb-6 pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
        <span>Mulai dari Rp 49.000 · Gratis untuk 5 tamu pertama</span>
        <span>Tanpa install aplikasi · Bisa di iPhone &amp; Android</span>
      </footer>

      <style>{`
        @keyframes floatIn {
          from {
            opacity: 0;
            transform: translateY(10px) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}