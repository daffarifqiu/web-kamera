'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export function KumaHeroMorph() {
  const [morphed, setMorphed] = useState(false);
  const [revealedPhones, setRevealedPhones] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t1 = setTimeout(() => setMorphed(true), 950);
    const t2 = setTimeout(() => setRevealedPhones(true), 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx, y: ny });
    if (!revealedPhones) setRevealedPhones(true);
  };

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative min-h-[92svh] flex flex-col items-center justify-between px-4 pt-20 pb-10 overflow-hidden bg-[#F7F4EF] text-[#1C1B19] select-none"
    >
      <style>{`
        @keyframes kumaFloatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        .kuma-float-1 { animation: kumaFloatSlow 5.2s ease-in-out infinite; }
        .kuma-float-2 { animation: kumaFloatSlow 6.1s ease-in-out 0.6s infinite; }
        .kuma-float-3 { animation: kumaFloatSlow 5.6s ease-in-out 1.2s infinite; }
      `}</style>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(184,58,45,0.11)_0%,transparent_64%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#DFD9CE_1px,transparent_1px)] [background-size:26px_26px] opacity-60"
      />

      <div className="relative z-10 max-w-5xl w-full mx-auto my-auto flex flex-col items-center">
        <div className="mb-6 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] font-mono text-[11px] text-[#57534E]">
          <span className="w-2 h-2 rounded-full bg-[#B83A2D] animate-pulse" />
          <span>DISPOSABLE CAMERA ACARA · TANPA INSTALL APLIKASI</span>
        </div>

        <div
          onClick={() => {
            setMorphed(true);
            setRevealedPhones((p) => !p);
          }}
          className="relative w-full max-w-4xl h-[340px] sm:h-[410px] flex items-center justify-center cursor-pointer"
          style={{ perspective: '1200px' }}
        >
          {/* PHONE 1: Kamera Tamu */}
          <div
            style={{
              transform: revealedPhones
                ? `translate3d(calc(-165px + ${tilt.x * -22}px), calc(12px + ${tilt.y * -16}px), 30px) rotateZ(${-9 + tilt.x * 3}deg)`
                : 'translate3d(0px, 24px, -120px) scale(0.72)',
              opacity: revealedPhones ? 1 : 0,
            }}
            className="hidden sm:block absolute transition-all duration-700 ease-out z-10"
          >
            <div className="kuma-float-1 w-[178px] aspect-[9/18.5] rounded-[28px] bg-[#1C1B19] p-2.5 shadow-2xl border border-white/15 text-[#F7F4EF] flex flex-col justify-between">
              <div className="flex items-center justify-between px-1.5 pt-1 font-mono text-[9px] text-[#A8A29E]">
                <span>kuma.</span>
                <span className="text-amber-300">18/24 EXP</span>
              </div>
              <div className="my-2 flex-1 rounded-2xl bg-gradient-to-br from-[#C86D44] via-[#8F432E] to-[#261E1B] flex flex-col items-center justify-center p-3">
                <div className="w-16 h-16 rounded-full border border-white/40 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#B83A2D]" />
                </div>
                <span className="mt-2 font-mono text-[8px] tracking-widest uppercase text-white/80">
                  GINGER 400
                </span>
              </div>
              <div className="pb-1 flex items-center justify-center gap-4">
                <span className="w-4 h-4 rounded-full bg-white/10" />
                <span className="w-9 h-9 rounded-full bg-[#B83A2D] ring-2 ring-[#F7F4EF]/80" />
                <span className="w-4 h-4 rounded-full bg-white/10" />
              </div>
            </div>
          </div>

          {/* PHONE 2: Kuma Vault */}
          <div
            style={{
              transform: revealedPhones
                ? `translate3d(calc(168px + ${tilt.x * 24}px), calc(-10px + ${tilt.y * -18}px), 40px) rotateZ(${8 + tilt.x * 3}deg)`
                : 'translate3d(0px, 24px, -120px) scale(0.72)',
              opacity: revealedPhones ? 1 : 0,
            }}
            className="hidden sm:block absolute transition-all duration-700 ease-out z-10"
          >
            <div className="kuma-float-2 w-[178px] aspect-[9/18.5] rounded-[28px] bg-[#F7F4EF] p-2.5 shadow-2xl border-2 border-[#1C1B19] text-[#1C1B19] flex flex-col justify-between">
              <div className="px-1 pt-1 flex items-center justify-between">
                <span className="font-serif font-bold text-xs">Kuma Vault</span>
                <span className="font-mono text-[8px] px-1.5 py-0.5 rounded bg-[#B83A2D] text-white">
                  142 FOTO
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 my-2 flex-1">
                <div className="rounded-xl bg-gradient-to-br from-[#E2955A] to-[#7D3E2B] p-1.5 flex items-end">
                  <span className="font-mono text-[7px] text-white/90">♥ 24</span>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-[#6D7B6E] to-[#2B332C] p-1.5 flex items-end">
                  <span className="font-mono text-[7px] text-white/90">♥ 19</span>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-[#4B4642] to-[#1C1B19] p-1.5 flex items-end">
                  <span className="font-mono text-[7px] text-white/90">MONO</span>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-[#D99B66] to-[#9E4735] p-1.5 flex items-end">
                  <span className="font-mono text-[7px] text-white/90">♥ 31</span>
                </div>
              </div>
              <div className="py-1.5 rounded-xl bg-[#1C1B19] text-[#F7F4EF] text-center font-mono text-[8px]">
                UNDUH SEMUA HD
              </div>
            </div>
          </div>

          {/* PHONE 3: Event Cover & QR */}
          <div
            style={{
              transform: revealedPhones
                ? `translate3d(calc(${tilt.x * 14}px), calc(118px + ${tilt.y * 16}px), 65px) rotateZ(${-2 + tilt.x * 2}deg)`
                : 'translate3d(0px, 40px, -80px) scale(0.8)',
              opacity: revealedPhones ? 1 : 0,
            }}
            className="absolute transition-all duration-700 ease-out z-20"
          >
            <div className="kuma-float-3 w-[235px] sm:w-[255px] rounded-2xl bg-[#EFECE6]/95 backdrop-blur border border-[#DFD9CE] p-3.5 shadow-xl flex items-center justify-between gap-3">
              <div className="text-left">
                <span className="font-mono text-[8px] font-bold tracking-widest text-[#B83A2D] uppercase">
                  THE WEDDING OF
                </span>
                <p className="font-serif text-base leading-tight text-[#1C1B19]">
                  Raka &amp; Nadya
                </p>
                <p className="font-mono text-[9px] text-[#57534E] mt-0.5">
                  Scan QR · 24 Ekspose
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#1C1B19] text-[#F7F4EF] flex flex-col items-center justify-center font-mono text-[8px] shrink-0">
                <span className="font-bold text-xs text-[#B83A2D]">QR</span>
                <span>SCAN</span>
              </div>
            </div>
          </div>

          {/* CENTER MORPH: Cat Camera -> kuma. */}
          <div
            style={{
              transform: `translate3d(${tilt.x * 10}px, ${-36 + tilt.y * 10}px, 90px)`,
            }}
            className="relative z-30 flex flex-col items-center justify-center transition-transform duration-200 ease-out"
          >
            <div
              className={`transition-all duration-700 ease-out flex flex-col items-center ${
                morphed
                  ? 'opacity-0 scale-50 -translate-y-4 pointer-events-none absolute'
                  : 'opacity-100 scale-100 translate-y-0'
              }`}
            >
              <div className="w-28 h-28 rounded-[32px] bg-[#1C1B19] text-[#F7F4EF] shadow-2xl flex items-center justify-center border-2 border-[#B83A2D]/40">
                <svg viewBox="0 0 120 120" className="w-20 h-20" fill="none">
                  <path
                    d="M28 42 L34 20 L50 36 Z"
                    fill="#B83A2D"
                    stroke="#F7F4EF"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M92 42 L86 20 L70 36 Z"
                    fill="#B83A2D"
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
                    fill="#2B2926"
                    stroke="#F7F4EF"
                    strokeWidth="3"
                  />
                  <circle cx="60" cy="66" r="18" stroke="#F7F4EF" strokeWidth="3" />
                  <circle cx="60" cy="66" r="9" fill="#B83A2D" />
                  <rect x="82" y="46" width="12" height="7" rx="2" fill="#F7F4EF" />
                </svg>
              </div>
            </div>

            <div
              className={`transition-all duration-700 ease-out text-center ${
                morphed
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-125 translate-y-3 pointer-events-none'
              }`}
            >
              <div className="inline-flex items-baseline font-serif font-bold text-6xl sm:text-8xl tracking-tight text-[#1C1B19]">
                <span>kuma</span>
                <span className="text-[#B83A2D]">.</span>
              </div>
              <p className="mt-1 font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] text-[#57534E]">
                ANALOG SOUL · SHARED MEMORIES
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 max-w-xl text-center space-y-5">
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            Ubah ponsel setiap tamu menjadi kamera disposable 24 ekspose. Tanpa install
            aplikasi—cukup scan QR di meja, jepret momen candid, dan buka bersama di{' '}
            <strong className="text-[#1C1B19]">Kuma Vault</strong>.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/create"
              className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E3024] text-[#F7F4EF] font-semibold text-sm transition shadow-lg"
            >
              Buat Kamera Acara Sekarang →
            </Link>
            <a
              href="#cara-kerja"
              className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-[#EFECE6] hover:bg-[#E4DFD5] border border-[#DFD9CE] text-[#1C1B19] font-semibold text-sm transition"
            >
              Lihat Cara Kerja
            </a>
          </div>
        </div>
      </div>

      <div className="relative z-10 pt-6 flex flex-col items-center gap-1.5 text-[#57534E]">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em]">
          Scroll ke bawah
        </span>
        <span className="w-px h-6 bg-gradient-to-b from-[#B83A2D] to-transparent animate-bounce" />
      </div>
    </section>
  );
}