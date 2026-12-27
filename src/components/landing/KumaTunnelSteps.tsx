'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { KumaLogo } from '@/components/KumaLogo';

interface FilmFrame {
  exp: string;
  code: string;
  title: string;
  desc: string;
  visual: 'setup' | 'qr' | 'camera' | 'vault';
}

const FRAMES: FilmFrame[] = [
  {
    exp: '01',
    code: '1A · SETUP',
    title: 'Bikin Event dalam 2 Menit',
    desc: 'Tentukan nama acara, jatah 24 ekspose per tamu, dan jadwal bukanya Galeri Kuma — beres dalam hitungan menit.',
    visual: 'setup',
  },
  {
    exp: '02',
    code: '2A · TABLE QR',
    title: 'Taruh Kartu QR di Tiap Meja',
    desc: 'Unduh kartu meja aesthetic ukuran A6 siap cetak. Tamu tinggal arahkan kamera HP tanpa perlu install aplikasi.',
    visual: 'qr',
  },
  {
    exp: '03',
    code: '3A · 24 EXP',
    title: 'Motret Jujur Sepanjang Acara',
    desc: 'Tamu menjepret momen candid kapan saja — tanpa preview berlebih, tanpa tombol hapus, persis kamera sekali pakai.',
    visual: 'camera',
  },
  {
    exp: '04',
    code: '4A · DEVELOP',
    title: 'Buka Bareng di Galeri Kuma',
    desc: 'Saat waktu buka tiba, seluruh hasil jepretan analog tamu terbuka serentak dalam satu galeri hangat.',
    visual: 'vault',
  },
];

export function KumaTunnelSteps() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressBarRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const counterTextRef = useRef<HTMLSpanElement>(null);

  // Target vs Current values for buttery-smooth 60fps inertia (damping)
  const targetProgressRef = useRef(0);
  const smoothProgressRef = useRef(0);
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const smoothTiltRef = useRef({ x: 0, y: 0 });

  const [, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
    let rafId: number;
    let lastTime = performance.now();

    const updateTargetScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      if (scrollable > 0) {
        const raw = -rect.top / scrollable;
        targetProgressRef.current = Math.max(0, Math.min(1, raw));
      }
    };

   const animateLoop = (now: number) => {
      // Delta time dalam satuan frame 60fps
      const dt = Math.min(3, (now - lastTime) / 16.667);
      lastTime = now;

      // Damping 0.068: sigap mengikuti jari/scroll, dengan ekor ease-out singkat ~0.45 detik
      const baseDamping = 0.068;
      const factor = 1 - Math.pow(1 - baseDamping, dt);

      const diff = targetProgressRef.current - smoothProgressRef.current;

      if (Math.abs(diff) > 0.00015) {
        smoothProgressRef.current += diff * factor;
      } else {
        smoothProgressRef.current = targetProgressRef.current;
      }

      // Smooth pointer tilt damping
      const tiltFactor = 1 - Math.pow(1 - 0.04, dt);
      smoothTiltRef.current.x +=
        (targetTiltRef.current.x - smoothTiltRef.current.x) * tiltFactor;
      smoothTiltRef.current.y +=
        (targetTiltRef.current.y - smoothTiltRef.current.y) * tiltFactor;

      const p = smoothProgressRef.current;

      // Apply continuous horizontal glide + subtle 3D ribbon angle to the unified track
      if (trackRef.current) {
        const maxShift = Math.max(
          0,
          trackRef.current.scrollWidth - window.innerWidth
        );
        const x = p * maxShift;
        const tiltY = smoothTiltRef.current.x * 5 - (p - 0.5) * 4;
        const tiltX = smoothTiltRef.current.y * -3.5;

        trackRef.current.style.transform = `translate3d(-${x.toFixed(
          2
        )}px, 0, 0) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(
          2
        )}deg)`;
      }

      // Smoothly elevate the inner photo card of whichever frame is closest to focus
      const exactFloat = p * (FRAMES.length - 1);
      const activeIdx = Math.min(
        FRAMES.length - 1,
        Math.max(0, Math.round(exactFloat))
      );

      frameRefs.current.forEach((el, idx) => {
        if (!el) return;
        const dist = Math.abs(idx - exactFloat);
        const popZ = Math.max(0, (1 - Math.min(1, dist)) * 22);
        const popScale = 1 + Math.max(0, (1 - Math.min(1, dist)) * 0.025);
        el.style.transform = `translate3d(0, 0, ${popZ.toFixed(
          1
        )}px) scale(${popScale.toFixed(4)})`;
      });

      // Update header counter & progress pills without triggering React re-renders
      if (counterTextRef.current) {
        counterTextRef.current.textContent = `EXP ${FRAMES[activeIdx].exp} / 04`;
      }

      progressBarRefs.current.forEach((bar, idx) => {
        if (!bar) return;
        if (idx === activeIdx) {
          bar.style.width = '28px';
          bar.style.backgroundColor = '#A03E2D';
        } else if (idx < activeIdx) {
          bar.style.width = '12px';
          bar.style.backgroundColor = '#1C1B19';
        } else {
          bar.style.width = '10px';
          bar.style.backgroundColor = 'rgba(28, 27, 25, 0.2)';
        }
      });

      rafId = requestAnimationFrame(animateLoop);
    };

    updateTargetScroll();
    window.addEventListener('scroll', updateTargetScroll, { passive: true });
    window.addEventListener('resize', updateTargetScroll, { passive: true });
    rafId = requestAnimationFrame(animateLoop);

    return () => {
      window.removeEventListener('scroll', updateTargetScroll);
      window.removeEventListener('resize', updateTargetScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    targetTiltRef.current = {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  };

  return (
    <section
      id="cara-kerja"
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        targetTiltRef.current = { x: 0, y: 0 };
      }}
      className="relative h-[420vh] bg-[#EFECE6] text-[#1C1B19]"
    >
      {/* Sticky 3D Light-Table Stage */}
      <div
        className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-between py-20 sm:py-24"
        style={{
          perspective: '1300px',
          perspectiveOrigin: '50% 52%',
        }}
      >
        {/* Warm Ambient Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_52%,_rgba(255,252,247,0.8)_0%,_rgba(229,222,210,0.94)_100%)]"
        />

        {/* TOP EDITORIAL HEADER */}
        <div className="relative z-20 max-w-7xl w-full mx-auto px-5 sm:px-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.22em] uppercase text-[#A03E2D]">
              <span>35MM FILM WORKFLOW</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#A03E2D]" />
            </div>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#1C1B19] mt-1">
              Empat langkah, jadi kenangan.
            </h2>
          </div>

          {/* Smoothly Updating Film Counter & Progress Pills */}
          <div className="flex items-center gap-3 self-start sm:self-end">
            <span
              ref={counterTextRef}
              className="font-mono text-xs font-bold text-[#1C1B19]"
            >
              EXP 01 / 04
            </span>
            <div className="flex items-center gap-1.5">
              {FRAMES.map((f, idx) => (
                <span
                  key={f.exp}
                  ref={(el) => {
                    progressBarRefs.current[idx] = el;
                  }}
                  style={{
                    width: idx === 0 ? '28px' : '10px',
                    backgroundColor:
                      idx === 0 ? '#A03E2D' : 'rgba(28, 27, 25, 0.2)',
                  }}
                  className="h-1.5 rounded-full transition-colors duration-300"
                />
              ))}
            </div>
          </div>
        </div>

        {/* CENTER 3D SEAMLESS CELLULOID FILM ROLL */}
        <div
          className="relative z-10 w-full my-auto flex items-center"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Soft Ground Contact Shadow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 -bottom-7 h-10 rounded-full bg-[#1C1B19]/20 blur-xl"
          />

          {/* Inertia-Driven Continuous Film Track */}
          <div
            ref={trackRef}
            style={{
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
            className="flex items-stretch pl-5 sm:pl-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))] pr-14 sm:pr-32"
          >
            {/* 3D Cylindrical Film Canister (Tabung Selongsong Roll Film) */}
            <div
              style={{
                transform: 'translateZ(14px) rotateY(10deg)',
                transformStyle: 'preserve-3d',
              }}
              className="shrink-0 w-24 sm:w-32 mr-1.5 relative flex flex-col justify-between rounded-2xl overflow-hidden shadow-[14px_24px_38px_-10px_rgba(24,23,21,0.52)] border border-white/15"
            >
              <div className="h-4 bg-gradient-to-r from-[#2B2926] via-[#57534E] to-[#181715] border-b border-black/60" />

              <div
                className="flex-1 flex flex-col items-center justify-center relative px-2"
                style={{
                  background:
                    'linear-gradient(90deg, #121110 0%, #2C2A26 28%, #44403C 42%, #1C1B19 72%, #0F0E0D 100%)',
                }}
              >
                <div className="w-full py-3 bg-[#A03E2D] border-y border-amber-200/30 flex items-center justify-center shadow-inner">
                  <span className="-rotate-90 whitespace-nowrap font-mono text-[9px] sm:text-[10px] tracking-[0.22em] text-[#FAF7F2] font-extrabold">
                    KUMA 400
                  </span>
                </div>
                <span className="mt-4 font-mono text-[8px] tracking-widest text-[#F7F4EF]/60">
                  24 EXP
                </span>
              </div>

              <div className="h-4 bg-gradient-to-r from-[#2B2926] via-[#57534E] to-[#181715] border-t border-black/60" />
              <div className="absolute inset-y-2 right-0 w-2.5 bg-[#0C0B0A] border-l border-white/10" />
            </div>

            {/* UNIFIED CONTINUOUS CELLULOID STRIP (Tanpa patahan antar-frame) */}
            <div
              style={{ transformStyle: 'preserve-3d' }}
              className="flex items-stretch rounded-l-2xl rounded-r-[32px] bg-gradient-to-b from-[#23211E] via-[#181715] to-[#12110F] shadow-[0_28px_58px_-14px_rgba(24,23,21,0.42),inset_0_1px_0_rgba(255,255,255,0.16)] border border-white/15 relative pr-4 sm:pr-6"
            >
              {/* Continuous Glossy Celluloid Sheen across the entire ribbon */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-25"
                style={{
                  background:
                    'linear-gradient(110deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.03) 35%, transparent 65%, rgba(255,255,255,0.08) 100%)',
                }}
              />

              {FRAMES.map((frame, index) => (
                <div
                  key={frame.exp}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="shrink-0 w-[305px] sm:w-[410px] text-[#F7F4EF] py-3.5 sm:py-4 px-3 sm:px-4 flex flex-col justify-between relative"
                >
                  {/* Top Sprocket Holes + Analog Edge Markings */}
                  <div className="relative z-10 flex items-center justify-between px-1 pb-2.5">
                    <div className="flex items-center gap-3.5 sm:gap-4">
                      {Array.from({ length: 6 }).map((_, sIdx) => (
                        <span
                          key={sIdx}
                          className="w-3 sm:w-3.5 h-4 sm:h-4.5 rounded-[3px] bg-[#EFECE6] shadow-[inset_0_2px_4px_rgba(24,23,21,0.45),0_1px_0_rgba(255,255,255,0.15)]"
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[9px] sm:text-[10px] font-bold tracking-widest text-amber-300/95">
                      ▸ {frame.code}
                    </span>
                  </div>

                  {/* Inner 3D Photo Card (Smoothly elevates as it enters center focus) */}
                  <div
                    ref={(el) => {
                      frameRefs.current[index] = el;
                    }}
                    style={{ willChange: 'transform' }}
                    className="relative z-10 flex-1 rounded-2xl bg-[#FAF7F2] text-[#1C1B19] p-4 sm:p-6 flex flex-col justify-between shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.9)] border border-black/35 overflow-hidden"
                  >
                    {/* Visual Preview Area per Step */}
                    <div className="h-36 sm:h-44 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] overflow-hidden relative flex items-center justify-center p-3 shadow-inner">
                      {frame.visual === 'setup' && (
                        <div className="w-full max-w-[230px] rounded-xl bg-[#FAF7F2] border border-[#DFD9CE] p-3 shadow-[0_10px_24px_-8px_rgba(28,27,25,0.2)] space-y-2 text-left">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#A03E2D]">
                              NEW EVENT
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#1C1B19] text-[#FAF7F2] font-mono text-[8px] shadow">
                              24 EXP
                            </span>
                          </div>
                          <p className="font-serif text-sm font-bold text-[#1C1B19]">
                            Raka &amp; Nadya Wedding
                          </p>
                          <div className="flex items-center justify-between pt-1 border-t border-[#EFECE6] font-mono text-[8px] text-[#57534E]">
                            <span>Vault Buka: Besok 19:00</span>
                            <span className="text-emerald-700 font-bold">SIAP ✓</span>
                          </div>
                        </div>
                      )}

                      {frame.visual === 'qr' && (
                        <div className="w-28 sm:w-32 rounded-xl bg-[#E3D3BE] border border-[#C9B69C] p-2.5 shadow-[0_14px_26px_-8px_rgba(28,27,25,0.32)] text-center -rotate-3">
                          <p className="font-mono text-[6px] tracking-widest uppercase text-[#57534E]">
                            SCAN &amp; JEPRET
                          </p>
                          <p className="font-serif text-[10px] font-bold text-[#1C1B19]">
                            Raka &amp; Nadya
                          </p>
                          <div className="my-1.5 mx-auto w-12 h-12 rounded-lg bg-white p-1 grid grid-cols-4 gap-0.5 shadow-inner">
                            {Array.from({ length: 16 }).map((_, qIdx) => (
                              <span
                                key={qIdx}
                                className={
                                  [0, 1, 2, 4, 6, 9, 10, 12, 14, 15].includes(qIdx)
                                    ? 'bg-[#1C1B19]'
                                    : 'bg-transparent'
                                }
                              />
                            ))}
                          </div>
                          <KumaLogo className="h-2.5 w-auto mx-auto" />
                        </div>
                      )}

                      {frame.visual === 'camera' && (
                        <div className="relative w-full h-full rounded-lg overflow-hidden shadow-md">
                          <img
                            src="https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=600&q=80"
                            alt="Candid Toast"
                            className="w-full h-full object-cover contrast-[1.06]"
                          />
                          <div className="absolute inset-0 bg-black/15 flex items-center justify-center">
                            <div className="w-11 h-11 rounded-full border border-white/75 flex items-center justify-center shadow">
                              <div className="w-1.5 h-1.5 rounded-full bg-[#A03E2D]" />
                            </div>
                          </div>
                          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/65 font-mono text-[8px] text-amber-300">
                            14/24 EXP · NO RETAKE
                          </span>
                        </div>
                      )}

                      {frame.visual === 'vault' && (
                        <div className="grid grid-cols-3 gap-1.5 w-full h-full">
                          <img
                            src="https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=300&q=80"
                            alt=""
                            className="w-full h-full object-cover rounded-lg shadow-sm"
                          />
                          <img
                            src="https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=300&q=80"
                            alt=""
                            className="w-full h-full object-cover rounded-lg shadow-sm"
                          />
                          <img
                            src="https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=300&q=80"
                            alt=""
                            className="w-full h-full object-cover rounded-lg shadow-sm"
                          />
                        </div>
                      )}
                    </div>

                    {/* Step Title & Description */}
                    <div className="pt-4 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#A03E2D]">
                          {frame.exp}.
                        </span>
                        <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1B19] leading-snug">
                          {frame.title}
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                        {frame.desc}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Sprocket Holes + Frame Number */}
                  <div className="relative z-10 flex items-center justify-between px-1 pt-2.5">
                    <div className="flex items-center gap-3.5 sm:gap-4">
                      {Array.from({ length: 6 }).map((_, sIdx) => (
                        <span
                          key={sIdx}
                          className="w-3 sm:w-3.5 h-4 sm:h-4.5 rounded-[3px] bg-[#EFECE6] shadow-[inset_0_2px_4px_rgba(24,23,21,0.45),0_1px_0_rgba(255,255,255,0.15)]"
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[#F7F4EF]/65">
                      {index + 1}A
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* BOTTOM FOOTER BAR: Film Advance Hint + CTA */}
        <div className="relative z-20 max-w-7xl w-full mx-auto px-5 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#57534E]">
            ← GULIR KE BAWAH UNTUK MEMUTAR ROLL FILM →
          </p>

          <Link
            href="/register?next=%2Fcreate"
            className="w-full sm:w-auto py-3.5 px-7 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition"
          >
            <span>Buat event gratis</span>
            <span>→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}