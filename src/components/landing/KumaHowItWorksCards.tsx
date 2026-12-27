'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

type AudienceTab = 'host' | 'guest';

interface HowCardItem {
  step: string;
  tag: string;
  title: string;
  description: string;
  accentLabel: string;
  videoUrl: string;
  posterUrl: string;
  videoAlt: string;
  soundFreq: number;
}

const HOST_CARDS: HowCardItem[] = [
  {
    step: '01',
    tag: '2 MENIT JADI',
    title: 'Siapkan Ruang Acaramu',
    description:
      'Tulis nama acara, atur jatah 24 foto per tamu, dan tentukan kapan galeri dibuka bareng.',
    accentLabel: 'Gratis 5 Tamu Awal',
    videoUrl:
      'https://assets.mixkit.co/videos/preview/mixkit-bride-and-groom-walking-in-a-field-at-sunset-42934-large.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85',
    videoAlt: 'Suasana acara untuk tuan rumah',
    soundFreq: 520,
  },
  {
    step: '02',
    tag: 'SIAP CETAK & SHARE',
    title: 'Taruh Kartu QR di Meja',
    description:
      'Kartu QR siap dicetak buat ditaruh di meja atau dibagikan lewat grup tamu.',
    accentLabel: 'Tanpa Aplikasi',
    videoUrl:
      'https://assets.mixkit.co/videos/preview/mixkit-wedding-rings-on-a-table-42938-large.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85',
    videoAlt: 'Meja acara dengan kartu QR',
    soundFreq: 640,
  },
  {
    step: '03',
    tag: 'GALERI KUMA HD',
    title: 'Buka & Unduh Semua Foto',
    description:
      'Semua foto candid tamu terkumpul rapi dan bisa kamu unduh sekaligus.',
    accentLabel: 'Tersimpan 1 Tahun',
    videoUrl:
      'https://assets.mixkit.co/videos/preview/mixkit-couple-holding-hands-at-sunset-42936-large.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=85',
    videoAlt: 'Galeri momen foto bersama',
    soundFreq: 760,
  },
];

const GUEST_CARDS: HowCardItem[] = [
  {
    step: '01',
    tag: 'SEKALI PINDAI',
    title: 'Arahkan Kamera ke QR',
    description:
      'Langsung kebuka di browser HP tanpa download aplikasi atau bikin akun.',
    accentLabel: 'Akses Instan',
    videoUrl:
      'https://assets.mixkit.co/videos/preview/mixkit-person-taking-a-photo-with-a-smartphone-43435-large.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85',
    videoAlt: 'Tamu memindai QR lewat HP',
    soundFreq: 540,
  },
  {
    step: '02',
    tag: '24 EKSPOSE ANALOG',
    title: 'Potret Momen Jujur',
    description:
      'Jatah 24 jepretan rasa kamera film—bikin tiap foto terasa spontan dan gak berlebihan.',
    accentLabel: 'Nuansa Film kuma.',
    videoUrl:
      'https://assets.mixkit.co/videos/preview/mixkit-friends-laughing-together-at-a-party-43440-large.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=85',
    videoAlt: 'Tamu memotret momen seru',
    soundFreq: 680,
  },
  {
    step: '03',
    tag: 'REVEAL SERENTAK',
    title: 'Kenangan Terbuka Bersama',
    description:
      'Hasil foto masuk ke ruang acara dan terbuka bareng saat waktunya tiba.',
    accentLabel: 'Momen Bersama',
    videoUrl:
      'https://assets.mixkit.co/videos/preview/mixkit-toast-with-glasses-at-a-celebration-43442-large.mp4',
    posterUrl:
      'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=900&q=85',
    videoAlt: 'Momen perayaan tamu dan host',
    soundFreq: 800,
  },
];

function playAnalogShutterAudio(baseFreq = 600) {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    window.setTimeout(() => {
      void ctx.close();
    }, 250);
  } catch {}
}

export function KumaHowItWorksCards() {
  const [audience, setAudience] = useState<AudienceTab>('host');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(true);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const cards = audience === 'host' ? HOST_CARDS : GUEST_CARDS;

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px) and (hover: hover)');
    const syncViewport = () => setIsDesktop(mq.matches);
    syncViewport();
    mq.addEventListener('change', syncViewport);
    return () => mq.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (isDesktop) {
        void vid.play().catch(() => {});
      } else if (activeIndex === idx) {
        void vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [isDesktop, activeIndex, audience]);

  const handleCardPress = (index: number, soundFreq: number) => {
    if (soundEnabled) {
      playAnalogShutterAudio(soundFreq);
    }

    if (!isDesktop) {
      const vid = videoRefs.current[index];
      if (vid) {
        if (vid.paused) {
          setActiveIndex(index);
          void vid.play().catch(() => {});
        } else {
          vid.pause();
          setActiveIndex(null);
        }
      }
      return;
    }

    setActiveIndex((prev) => (prev === index ? null : index));
  };

  const toggleSoundMode = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playAnalogShutterAudio(580);
    }
  };

  return (
    <section
      id="cara-kerja"
      className="relative bg-gradient-to-b from-[#F7F4EF] via-[#FAF7F3] to-[#F3ECE3] dark:from-[#12110F] dark:via-[#151412] dark:to-[#11100E] text-[#1C1B19] dark:text-[#F5F1EA] py-20 sm:py-28 overflow-hidden border-t border-[#E6DFD5] dark:border-white/10 transition-colors duration-300"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 right-0 w-[26rem] h-[26rem] rounded-full bg-[#AD5D4E]/[0.09] blur-3xl"
      />

      <div
        aria-hidden="true"
        className="absolute top-6 left-4 sm:left-10 z-0 opacity-[0.055] font-sans font-extrabold text-[8.5rem] sm:text-[13rem] leading-none text-[#AD5D4E] pointer-events-none select-none tracking-tighter"
      >
        02
      </div>

      <div className="w-full max-w-7xl mx-auto px-5 sm:px-10 relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 sm:mb-16 gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#AD5D4E] font-bold block">
                CARA KERJA
              </span>
              <button
                type="button"
                onClick={toggleSoundMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[10px] font-bold border transition cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#AD5D4E] text-white border-[#AD5D4E]'
                    : 'bg-white/80 dark:bg-[#1E1C19] text-[#57534E] dark:text-[#C4BDB3] border-[#DFD6C7] dark:border-white/15 hover:border-[#AD5D4E]'
                }`}
              >
                <span>{soundEnabled ? '🔊' : '🔇'}</span>
                <span>{soundEnabled ? 'SUARA SHUTTER ON' : 'SUARA SHUTTER'}</span>
              </button>
            </div>
            <h2 className="text-4xl sm:text-6xl leading-[1.04] tracking-tight font-serif text-[#1C1B19] dark:text-[#F5F1EA]">
              Abadikan Cerita, <br />
              <span className="text-[#AD5D4E] font-normal italic">Tanpa Aplikasi.</span>
            </h2>
          </div>

          <div className="flex gap-6 sm:gap-8 items-baseline border-b border-[#AD5D4E]/20 pb-2">
            <button
              type="button"
              onClick={() => {
                setAudience('host');
                setActiveIndex(null);
                if (soundEnabled) playAnalogShutterAudio(520);
              }}
              className={`text-lg sm:text-2xl font-sans tracking-tight pb-1.5 transition-colors cursor-pointer ${
                audience === 'host'
                  ? 'text-[#1C1B19] dark:text-[#F5F1EA] font-extrabold border-b-2 border-[#AD5D4E]'
                  : 'text-[#A8A29E] hover:text-[#57534E] dark:hover:text-[#D6CFC5] font-medium'
              }`}
            >
              Untuk Tuan Rumah
            </button>
            <button
              type="button"
              onClick={() => {
                setAudience('guest');
                setActiveIndex(null);
                if (soundEnabled) playAnalogShutterAudio(640);
              }}
              className={`text-lg sm:text-2xl font-sans tracking-tight pb-1.5 transition-colors cursor-pointer ${
                audience === 'guest'
                  ? 'text-[#1C1B19] dark:text-[#F5F1EA] font-extrabold border-b-2 border-[#AD5D4E]'
                  : 'text-[#A8A29E] hover:text-[#57534E] dark:hover:text-[#D6CFC5] font-medium'
              }`}
            >
              Untuk Tamu
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {cards.map((card, index) => {
            const isActive = activeIndex === index;
            return (
              <article
                key={`${audience}-${card.step}`}
                onClick={() => handleCardPress(index, card.soundFreq)}
                className={`group relative h-[440px] sm:h-[500px] w-full rounded-[32px] overflow-hidden flex flex-col justify-between p-7 sm:p-8 transition-all duration-300 cursor-pointer bg-[#1C1B19] border shadow-[0_24px_50px_-18px_rgba(36,35,30,0.28)] ${
                  isActive
                    ? 'border-[#AD5D4E] ring-2 ring-[#AD5D4E]/35'
                    : 'border-white/15 hover:border-[#AD5D4E]/55'
                }`}
              >
                {/* Video Asli */}
                <div className="absolute inset-0 w-full h-full bg-[#1C1B19]">
                  <video
                    ref={(el) => {
                      videoRefs.current[index] = el;
                    }}
                    src={card.videoUrl}
                    poster={card.posterUrl}
                    autoPlay={isDesktop}
                    loop
                    muted
                    playsInline
                    preload="metadata"
                    aria-label={card.videoAlt}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#191715] via-[#191715]/55 to-black/15" />
                  <div className="absolute inset-0 bg-[#AD5D4E]/[0.08] mix-blend-multiply" />
                </div>

                {/* Atas: Nomor Langkah & Indikator Klik di Mobile */}
                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 font-mono text-xs font-semibold text-white tracking-wider">
                      {card.step}
                    </span>
                    {!isDesktop && (
                      <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 font-mono text-[10px] text-[#F5DFD6]">
                        {isActive ? '❚❚ Sedang Diputar' : '▶ Tap untuk Putar'}
                      </span>
                    )}
                  </div>

                  <div className="w-10 h-10 rounded-full border border-white/25 flex items-center justify-center bg-white/15 backdrop-blur-md text-white group-hover:bg-[#AD5D4E] group-hover:border-[#AD5D4E] transition-all duration-300">
                    <span className="text-sm leading-none">↗</span>
                  </div>
                </div>

                {/* Bawah: Tipografi Kartu */}
                <div className="relative z-10 mt-auto">
                  <h3 className="text-white text-2xl sm:text-[28px] tracking-tight leading-snug mb-2.5 font-serif">
                    {card.title}
                  </h3>
                  <p className="text-white/85 text-xs sm:text-sm leading-relaxed mb-5 font-sans">
                    {card.description}
                  </p>
                  <div className="flex justify-between items-center text-white border-t border-white/15 pt-4">
                    <span className="text-base sm:text-lg font-serif italic text-[#F5DFD6]">
                      {card.accentLabel}
                    </span>
                    <span className="text-[10px] sm:text-[11px] tracking-[0.16em] uppercase text-white/70 font-sans font-semibold">
                      {card.tag}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-12 sm:mt-16 flex justify-center">
          <Link
            href="/register?next=%2Fcreate"
            className="group inline-flex items-center gap-3 px-8 py-4 bg-[#AD5D4E] hover:bg-[#964D3F] text-white rounded-full transition-all shadow-[0_14px_30px_-8px_rgba(173,93,78,0.45)]"
          >
            <span className="font-sans font-bold tracking-wide text-sm">
              Buat Ruang Acaramu Gratis
            </span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}