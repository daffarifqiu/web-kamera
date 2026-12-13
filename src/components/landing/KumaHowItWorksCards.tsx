'use client';

import React, { useState } from 'react';
import Link from 'next/link';

type AudienceTab = 'host' | 'guest';

interface HowCardItem {
  step: string;
  tag: string;
  title: string;
  description: string;
  accentLabel: string;
  imageUrl: string;
  imageAlt: string;
}

const HOST_CARDS: HowCardItem[] = [
  {
    step: '01',
    tag: '2 MENIT JADI',
    title: 'Siapkan Ruang Acaramu',
    description:
      'Tulis nama perayaan, atur jatah 24 ekspose per tamu, dan tentukan kapan galeri dibuka bersama.',
    accentLabel: 'Gratis 5 Tamu Awal',
    imageUrl:
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85',
    imageAlt: 'Persiapan suasana acara hangat',
  },
  {
    step: '02',
    tag: 'SIAP CETAK & SHARE',
    title: 'Taruh Kartu QR di Meja',
    description:
      'Desain kartu meja sudah langsung jadi untuk dicetak, atau bagikan tautannya ke grup tamu.',
    accentLabel: 'Tanpa Aplikasi',
    imageUrl:
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85',
    imageAlt: 'Kartu meja dan dekorasi acara',
  },
  {
    step: '03',
    tag: 'KUMA VAULT HD',
    title: 'Buka & Unduh Semua Foto',
    description:
      'Ratusan momen candid dari sudut pandang tamu terkumpul rapi dan siap diunduh sekaligus.',
    accentLabel: 'Tersimpan 1 Tahun',
    imageUrl:
      'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=85',
    imageAlt: 'Kumpulan momen foto candid di galeri',
  },
];

const GUEST_CARDS: HowCardItem[] = [
  {
    step: '01',
    tag: 'SEKALI PINDAI',
    title: 'Arahkan Kamera ke QR',
    description:
      'Langsung terbuka di browser HP iOS maupun Android tanpa mengunduh aplikasi atau membuat akun.',
    accentLabel: 'Akses Instan',
    imageUrl:
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85',
    imageAlt: 'Memindai QR untuk membuka kamera',
  },
  {
    step: '02',
    tag: '24 EKSPOSE ANALOG',
    title: 'Potret Momen Jujur',
    description:
      'Nikmati sensasi kamera disposable klasik tanpa tombol hapus—setiap jepretan terasa spontan dan hangat.',
    accentLabel: 'Nuansa Film kuma.',
    imageUrl:
      'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=85',
    imageAlt: 'Tamu memotret momen candid',
  },
  {
    step: '03',
    tag: 'REVEAL SERENTAK',
    title: 'Kenangan Terbuka Bersama',
    description:
      'Semua hasil foto tersimpan otomatis ke ruang tuan rumah dan dibuka serentak saat waktunya tiba.',
    accentLabel: 'Momen Bersama',
    imageUrl:
      'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=900&q=85',
    imageAlt: 'Kebersamaan tamu dan tuan rumah',
  },
];

export function KumaHowItWorksCards() {
  const [audience, setAudience] = useState<AudienceTab>('host');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const cards = audience === 'host' ? HOST_CARDS : GUEST_CARDS;

  return (
    <section
      id="cara-kerja"
      className="relative bg-gradient-to-b from-[#F7F4EF] via-[#FAF7F3] to-[#F3ECE3] text-[#1C1B19] py-20 sm:py-28 overflow-hidden border-t border-[#E6DFD5]"
    >
      {/* Ambient Terracotta Glow Halus */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 right-0 w-[26rem] h-[26rem] rounded-full bg-[#AD5D4E]/[0.09] blur-3xl"
      />

      {/* Angka Dekoratif Besar di Latar Belakang */}
      <div
        aria-hidden="true"
        className="absolute top-6 left-4 sm:left-10 z-0 opacity-[0.055] font-sans font-extrabold text-[8.5rem] sm:text-[13rem] leading-none text-[#AD5D4E] pointer-events-none select-none tracking-tighter"
      >
        02
      </div>

      <div className="w-full max-w-7xl mx-auto px-5 sm:px-10 relative z-10">
        {/* Header Editorial + Segmentasi Tuan Rumah & Tamu */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 sm:mb-16 gap-6">
          <div className="space-y-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#AD5D4E] font-bold block">
              CARA KERJA
            </span>
            <h2 className="text-4xl sm:text-6xl leading-[1.04] tracking-tight font-serif text-[#1C1B19]">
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
              }}
              className={`text-lg sm:text-2xl font-sans tracking-tight pb-1.5 transition-colors cursor-pointer ${
                audience === 'host'
                  ? 'text-[#1C1B19] font-extrabold border-b-2 border-[#AD5D4E]'
                  : 'text-[#A8A29E] hover:text-[#57534E] font-medium'
              }`}
            >
              Untuk Tuan Rumah
            </button>
            <button
              type="button"
              onClick={() => {
                setAudience('guest');
                setActiveIndex(null);
              }}
              className={`text-lg sm:text-2xl font-sans tracking-tight pb-1.5 transition-colors cursor-pointer ${
                audience === 'guest'
                  ? 'text-[#1C1B19] font-extrabold border-b-2 border-[#AD5D4E]'
                  : 'text-[#A8A29E] hover:text-[#57534E] font-medium'
              }`}
            >
              Untuk Tamu
            </button>
          </div>
        </div>

        {/* Grid 3 Kartu Editorial Full-Bleed yang Tenang & Mudah Dibaca */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {cards.map((card, index) => {
            const isTouched = activeIndex === index;
            return (
              <article
                key={`${audience}-${card.step}`}
                onClick={() => setActiveIndex(isTouched ? null : index)}
                className={`group relative h-[440px] sm:h-[500px] w-full rounded-[32px] overflow-hidden flex flex-col justify-between p-7 sm:p-8 transition-all duration-500 hover:-translate-y-1.5 cursor-pointer bg-white/60 backdrop-blur-xl border shadow-[0_24px_50px_-18px_rgba(36,35,30,0.22)] ${
                  isTouched
                    ? 'border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30'
                    : 'border-white/80 hover:border-[#AD5D4E]/50'
                }`}
              >
                {/* Foto Editorial Penuh dengan Overlay Hangat */}
                <div className="absolute inset-0 w-full h-full">
                  <img
                    src={card.imageUrl}
                    alt={card.imageAlt}
                    className={`w-full h-full object-cover transition-transform duration-700 ${
                      isTouched ? 'scale-105' : 'group-hover:scale-105'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#191715] via-[#191715]/60 to-black/15" />
                  <div className="absolute inset-0 bg-[#AD5D4E]/[0.08] mix-blend-multiply" />
                </div>

                {/* Atas: Nomor Langkah & Tombol Kaca */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 font-mono text-xs font-semibold text-white tracking-wider">
                    {card.step}
                  </span>

                  <div className="w-10 h-10 rounded-full border border-white/25 flex items-center justify-center bg-white/15 backdrop-blur-md text-white group-hover:bg-[#AD5D4E] group-hover:border-[#AD5D4E] transition-all duration-300">
                    <span className="text-sm leading-none">↗</span>
                  </div>
                </div>

                {/* Bawah: Tipografi Bersih dengan Kontras Tinggi */}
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

        {/* Tombol CTA Bawah */}
        <div className="mt-12 sm:mt-16 flex justify-center">
          <Link
            href="/create"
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