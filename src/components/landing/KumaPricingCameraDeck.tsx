'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { KUMA_PACKAGES } from '@/lib/packages';

function OdometerDigits({ value }: { value: string }) {
  const digits = value.padStart(2, '0').split('');
  const nums = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  return (
    <span className="inline-flex overflow-hidden h-[1.15em] leading-[1.15em] font-mono font-bold text-[#1C1B19]">
      {digits.map((ch, idx) => {
        const num = Number.isNaN(Number(ch)) ? 0 : Number(ch);
        return (
          <span key={idx} className="inline-block h-[1.15em] overflow-hidden">
            <span
              className="flex flex-col transition-transform duration-500 ease-out"
              style={{ transform: `translateY(-${num * 1.15}em)` }}
            >
              {nums.map((n) => (
                <span key={n} className="h-[1.15em] flex items-center justify-center">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

const TIER_VIBE_META: {
  label: string;
  accentPill: string;
  dotColor: string;
}[] = [
  {
    label: 'Intimate Gathering',
    accentPill: 'bg-[#AD5D4E]/12 text-[#AD5D4E]',
    dotColor: 'bg-[#AD5D4E]',
  },
  {
    label: 'Acara Keluarga & Sahabat',
    accentPill: 'bg-[#AD5D4E]/15 text-[#964D3F]',
    dotColor: 'bg-[#AD5D4E]',
  },
  {
    label: 'Paling Sering Dipilih',
    accentPill: 'bg-[#4A6350]/14 text-[#3A5040]',
    dotColor: 'bg-[#4A6350]',
  },
  {
    label: 'Resepsi & Perayaan Besar',
    accentPill: 'bg-[#4A6350]/16 text-[#2F4234]',
    dotColor: 'bg-[#4A6350]',
  },
  {
    label: 'Grand Ballroom & Gala',
    accentPill: 'bg-[#9A7B4F]/16 text-[#7D623C]',
    dotColor: 'bg-[#9A7B4F]',
  },
  {
    label: 'Festival & Konser',
    accentPill: 'bg-[#9A7B4F]/18 text-[#7D623C]',
    dotColor: 'bg-[#9A7B4F]',
  },
  {
    label: 'Signature Unlimited',
    accentPill: 'bg-[#9A7B4F]/20 text-[#6E5532]',
    dotColor: 'bg-[#9A7B4F]',
  },
];

export function KumaPricingCameraDeck() {
  const paidPackages = KUMA_PACKAGES.filter((p) => p.id !== 'trial_5');
  const [selectedIndex, setSelectedIndex] = useState<number>(2);

  const activePkg = paidPackages[selectedIndex] || paidPackages[1];
  const isUnlimited = activePkg.maxGuests >= 999999;
  const vibe = TIER_VIBE_META[selectedIndex] || TIER_VIBE_META[1];

  const perGuestCost = isUnlimited
    ? null
    : Math.round(activePkg.price / Math.max(1, activePkg.maxGuests));

  return (
    <section
      id="harga"
      className="py-20 sm:py-28 px-4 sm:px-6 bg-[#F3EDE4] text-[#1C1B19] border-t border-[#E4DCD0]"
    >
      <div className="max-w-4xl mx-auto space-y-10 sm:space-y-12">
        {/* Header Section */}
        <div className="text-center space-y-2.5 max-w-xl mx-auto">
          <span className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#AD5D4E] font-bold block">
            HARGA TRANSPARAN · SEKALI BAYAR
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
            Pilih kapasitas tamu acaramu
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
            Ketuk perkiraan jumlah tamu di bawah untuk melihat total foto di Galeri Kuma dan harga paket sekali bayar.
          </p>
        </div>

        {/* NEUMORPHIC CAMERA CONSOLE (Satu Kesatuan Nyaman di Mobile & Desktop) */}
        <div
          data-testid="pricing-camera"
          className="mx-auto w-full max-w-[44rem] rounded-[36px] bg-[#F3EDE4] p-5 sm:p-8 shadow-[14px_14px_32px_#DDD4C7,-14px_-14px_32px_#FFFFFF] border border-white/60 space-y-6 sm:space-y-7"
        >
          {/* Baris Atas: Identitas Kamera & Indikator Roll 24 EXP */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-serif font-bold text-xl sm:text-2xl tracking-tight text-[#1C1B19]">
                kuma<span className="text-[#AD5D4E]">.</span>
              </span>
              <span
                className={`font-mono text-[10px] sm:text-[11px] px-3 py-1 rounded-full font-bold tracking-wide transition-colors duration-300 ${vibe.accentPill}`}
              >
                {vibe.label}
              </span>
            </div>

            {/* Counter Roll Film Neumorphic */}
            <div className="flex items-center gap-2 rounded-2xl bg-[#F3EDE4] px-3 py-1.5 shadow-[inset_3px_3px_7px_#DDD4C7,inset_-3px_-3px_7px_#FFFFFF]">
              <span className="font-mono text-[9px] text-[#78716C] font-bold uppercase tracking-wider">
                ROLL
              </span>
              <div className="text-xs sm:text-sm">
                <OdometerDigits value="24" />
              </div>
              <span className="font-mono text-[9px] text-[#78716C] font-bold">
                EXP
              </span>
            </div>
          </div>

          {/* SELEKTOR KAPASITAS SEKALI KETUK (TACTILE NEUMORPHIC PILLS) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#78716C] font-bold">
                KETUK JUMLAH TAMU
              </span>
              <span className="font-mono text-[11px] font-bold text-[#AD5D4E]">
                {activePkg.name}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
              {paidPackages.map((pkg, idx) => {
                const isSelected = idx === selectedIndex;
                const label = pkg.maxGuests >= 999999 ? '∞' : `${pkg.maxGuests}`;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`py-3 sm:py-3.5 px-2 rounded-2xl font-mono text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      isSelected
                        ? 'bg-[#EFE8DD] text-[#AD5D4E] shadow-[inset_4px_4px_9px_#D9CFC0,inset_-4px_-4px_9px_#FFFFFF] ring-1 ring-[#AD5D4E]/35 scale-[0.98]'
                        : 'bg-[#F3EDE4] text-[#57534E] hover:text-[#1C1B19] shadow-[5px_5px_11px_#DDD4C7,-5px_-5px_11px_#FFFFFF] active:scale-95'
                    }`}
                  >
                    <span className="text-sm sm:text-base leading-none">{label}</span>
                    <span className="text-[9px] opacity-70 font-sans font-medium">
                      {pkg.maxGuests >= 999999 ? 'Bebas' : 'Tamu'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* LAYAR RINGKASAN CEKUNG (NEUMORPHIC RECESSED DISPLAY) */}
          <div className="rounded-[26px] bg-[#EFE8DD]/75 p-5 sm:p-7 shadow-[inset_6px_6px_14px_#DDD4C7,inset_-6px_-6px_14px_#FFFFFF] border border-white/50 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#78716C] font-bold">
                  KAPASITAS PERANGKAT TAMU
                </p>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <p
                    data-testid="pricing-guests"
                    className="font-serif text-4xl sm:text-6xl font-bold text-[#1C1B19] leading-none tracking-tight"
                  >
                    {isUnlimited ? 'Unlimited' : activePkg.maxGuests}
                  </p>
                  {!isUnlimited && (
                    <span className="font-sans text-sm sm:text-base font-semibold text-[#57534E]">
                      perangkat tamu
                    </span>
                  )}
                </div>
              </div>

              <div className="sm:text-right">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#78716C] font-bold">
                  HARGA SEKALI BAYAR
                </p>
                <p className="font-serif text-3xl sm:text-4xl font-bold text-[#1C1B19] mt-1">
                  Rp {activePkg.price.toLocaleString('id-ID')}
                </p>
                <p className="font-mono text-[10px] text-[#AD5D4E] font-semibold mt-0.5">
                  {perGuestCost
                    ? `Hanya ~Rp ${perGuestCost.toLocaleString('id-ID')} / tamu`
                    : 'Bebas mengundang seluruh tamu'}
                </p>
              </div>
            </div>

            {/* 3 Benefit Utama dalam Kapsul Timbul */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
              {[
                {
                  title: 'Tanpa Aplikasi',
                  desc: 'Langsung buka via QR',
                },
                {
                  title: isUnlimited
                    ? 'Foto Tanpa Batas'
                    : `Hingga ${(activePkg.maxGuests * 24).toLocaleString('id-ID')} Foto`,
                  desc: '24 ekspose per tamu',
                },
                {
                  title: 'Galeri Kuma HD',
                  desc: 'Unduh ZIP & kartu meja',
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="rounded-2xl bg-[#F3EDE4] px-4 py-3 shadow-[4px_4px_10px_#DDD4C7,-4px_-4px_10px_#FFFFFF] flex sm:flex-col items-center sm:items-start justify-between gap-1"
                >
                  <span className="font-bold text-xs sm:text-sm text-[#1C1B19]">
                    {feat.title}
                  </span>
                  <span className="font-mono text-[10px] text-[#78716C]">
                    {feat.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* TOMBOL AKSI UTAMA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <Link
              href={`/register?next=${encodeURIComponent(`/create?tier=${activePkg.id}`)}`}
              className="w-full py-4 px-6 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white font-bold text-xs sm:text-sm text-center transition shadow-[0_12px_24px_-6px_rgba(173,93,78,0.45)]"
            >
              Pilih Paket Ini →
            </Link>
            <Link
              href="/register?next=%2Fcreate"
              className="w-full py-4 px-6 rounded-full bg-[#F3EDE4] hover:bg-[#ECE4D8] text-[#1C1B19] font-bold text-xs sm:text-sm text-center transition shadow-[6px_6px_14px_#DDD4C7,-6px_-6px_14px_#FFFFFF]"
            >
              Coba Gratis Dulu (5 Tamu)
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}