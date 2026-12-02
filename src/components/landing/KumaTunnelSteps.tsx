'use client';

import React, { useEffect, useRef, useState } from 'react';

const STEPS_DATA = [
  {
    num: '01',
    title: 'Bikin Event Kamu',
    desc: 'Pilih kapasitas tamu, atur preset film analog, dan tentukan kapan Kuma Vault dibuka—selesai dalam 2 menit.',
  },
  {
    num: '02',
    title: 'Bagikan Kartu QR',
    desc: 'Cetak kartu meja A6 atau bagikan tautannya. Tamu tinggal scan QR dan kamera langsung terbuka di browser HP.',
  },
  {
    num: '03',
    title: 'Motret 24 Ekspose',
    desc: 'Tamu membidik momen jujur sepanjang acara dengan jatah 24 jepretan per roll—tanpa ribet mengunduh aplikasi.',
  },
  {
    num: '04',
    title: 'Kuma Vault Reveal',
    desc: 'Semua foto tamu terkumpul rapi dalam satu arsip HD. Unduh satuan atau seluruh galeri dalam satu klik ZIP.',
  },
];

const FLOATING_CARDS = [
  {
    label: 'THE WEDDING OF',
    title: 'Daffa & Intan',
    meta: '24 EXP · GINGER 400',
    x: -290,
    y: -135,
    rot: -7,
    accent: 'bg-[#1C1B19] text-[#F7F4EF]',
  },
  {
    label: 'KARTU MEJA QR',
    title: 'Scan & Jepret',
    meta: 'MEJA TAMU · A6',
    x: 295,
    y: -115,
    rot: 6,
    accent: 'bg-[#B83A2D] text-[#F7F4EF]',
  },
  {
    label: 'KUMA VAULT',
    title: '318 Foto Terkumpul',
    meta: 'HD MASTER READY',
    x: -275,
    y: 145,
    rot: 5,
    accent: 'bg-[#EFECE6] text-[#1C1B19]',
  },
  {
    label: 'FILM ROLL',
    title: 'Salatiga 200',
    meta: 'ANALOG GRAIN',
    x: 280,
    y: 150,
    rot: -6,
    accent: 'bg-[#1C1B19] text-[#F7F4EF]',
  },
  {
    label: 'ENGAGEMENT',
    title: 'Alya & Dimas',
    meta: 'LIVE REVEAL',
    x: -330,
    y: 5,
    rot: -10,
    accent: 'bg-[#EFECE6] text-[#1C1B19]',
  },
  {
    label: 'BIRTHDAY BASH',
    title: '24th Chapter',
    meta: 'DIGICAM 04',
    x: 330,
    y: 10,
    rot: 9,
    accent: 'bg-[#EFECE6] text-[#1C1B19]',
  },
];

export function KumaTunnelSteps() {
  const sectionRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const totalScrollable = rect.height - window.innerHeight;
      if (totalScrollable <= 0) return;
      const pct = Math.max(0, Math.min(1, -rect.top / totalScrollable));
      setProgress(pct);
    };
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const activeStepIdx = Math.min(
    STEPS_DATA.length - 1,
    Math.floor(progress * STEPS_DATA.length)
  );

  return (
    <section
      id="cara-kerja"
      ref={sectionRef}
      data-testid="tunnel-steps"
      className="relative bg-[#F7F4EF] text-[#1C1B19]"
      style={{ height: '340vh' }}
    >
      <div
        className="sticky top-0 flex items-center justify-center overflow-hidden"
        style={{ height: '100svh' }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#DFD9CE_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_72%_72%_at_50%_50%,#000_45%,transparent_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(184,58,45,0.16)_0%,transparent_65%)]"
        />

        <div className="absolute inset-x-4 top-20 z-20 flex flex-col items-center gap-2.5">
          <div
            aria-hidden="true"
            className="h-1 w-36 overflow-hidden rounded-full bg-[#1C1B19]/10 sm:w-44"
          >
            <div
              className="h-full origin-left rounded-full bg-[#B83A2D] transition-transform duration-75"
              style={{ transform: `scaleX(${Math.max(0.06, progress)})` }}
            />
          </div>
          <div className="font-serif font-bold text-xl tracking-tight">
            kuma<span className="text-[#B83A2D]">.</span>
          </div>
          <h2 className="text-center font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#57534E]">
            Empat langkah, selesai.
          </h2>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 isolate"
          style={{ perspective: '1200px' }}
        >
          {FLOATING_CARDS.map((card, i) => {
            const cycle = (progress * 1.65 + i * 0.166) % 1;
            const z = -1400 + cycle * 1880;
            const fadeIn = Math.min(1, cycle * 4.5);
            const fadeOut = cycle > 0.78 ? Math.max(0, 1 - (cycle - 0.78) / 0.22) : 1;
            return (
              <div
                key={card.title}
                style={{
                  transform: `translate3d(calc(-50% + ${card.x}px), calc(-50% + ${card.y}px), ${z}px) rotateZ(${card.rot}deg)`,
                  opacity: fadeIn * fadeOut,
                  zIndex: Math.round(2000 + z),
                }}
                className={`hidden md:flex flex-col justify-between absolute left-1/2 top-1/2 w-44 h-56 rounded-2xl p-4 shadow-2xl border border-[#DFD9CE]/70 will-change-transform ${card.accent}`}
              >
                <span className="font-mono text-[9px] tracking-widest uppercase opacity-75">
                  {card.label}
                </span>
                <div className="my-auto py-3 border-y border-current/15">
                  <p className="font-serif text-xl leading-snug">{card.title}</p>
                </div>
                <span className="font-mono text-[9px] text-[#B83A2D] font-bold">
                  {card.meta}
                </span>
              </div>
            );
          })}
        </div>

        <div className="relative z-20 h-72 w-full max-w-xl px-6">
          <div
            aria-hidden="true"
            className="absolute -inset-x-12 -inset-y-10 bg-[radial-gradient(closest-side,#F7F4EF_62%,transparent_100%)]"
          />
          {STEPS_DATA.map((st, idx) => {
            const isCurrent = idx === activeStepIdx;
            const isPast = idx < activeStepIdx;
            return (
              <div
                key={st.num}
                style={{
                  opacity: isCurrent ? 1 : 0,
                  transform: isCurrent
                    ? 'translateY(0px) scale(1)'
                    : isPast
                    ? 'translateY(-18px) scale(0.97)'
                    : 'translateY(18px) scale(0.97)',
                }}
                className="absolute inset-0 flex flex-col items-center justify-center text-center transition-all duration-500 ease-out pointer-events-none"
              >
                <span className="font-mono text-sm font-bold text-[#B83A2D]">
                  {st.num}
                </span>
                <h3 className="mt-2 font-serif text-3xl font-bold leading-tight sm:text-5xl text-[#1C1B19]">
                  {st.title}
                </h3>
                <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-[#57534E] sm:text-base">
                  {st.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="absolute bottom-8 z-20 flex items-center gap-2">
          {STEPS_DATA.map((st, idx) => (
            <span
              key={st.num}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === activeStepIdx ? 'w-8 bg-[#B83A2D]' : 'w-2 bg-[#1C1B19]/20'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}