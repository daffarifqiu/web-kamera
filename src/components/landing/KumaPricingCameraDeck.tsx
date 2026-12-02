'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { KUMA_PACKAGES } from '@/lib/packages';

function OdometerDigits({ value }: { value: string }) {
  const digits = value.padStart(2, '0').split('');
  const nums = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  return (
    <span className="inline-flex overflow-hidden h-[1.15em] leading-[1.15em] font-mono font-bold text-[#F7F4EF]">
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

export function KumaPricingCameraDeck() {
  const paidPackages = KUMA_PACKAGES.filter((p) => p.id !== 'trial_5');
  const [selectedIndex, setSelectedIndex] = useState<number>(1);

  const activePkg = paidPackages[selectedIndex] || paidPackages[1];
  const isUnlimited = activePkg.maxGuests >= 999999;
  const isDarkCamera = selectedIndex >= 3;

  const cameraShellTone =
    selectedIndex === 0
      ? 'from-[#EFECE6] to-[#E2DDD3] border-[#CFC8BA]'
      : selectedIndex <= 2
      ? 'from-[#F7F4EF] to-[#EAE4D9] border-[#D6CEC0]'
      : selectedIndex <= 4
      ? 'from-[#2A2825] to-[#1C1B19] border-[#3F3C37] text-[#F7F4EF]'
      : 'from-[#B83A2D] to-[#8F2A20] border-[#D95345] text-[#F7F4EF]';

  return (
    <section
      id="harga"
      className="py-16 sm:py-24 px-4 bg-[#EFECE6]/65 border-t border-[#DFD9CE]"
    >
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="text-center space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B83A2D] font-bold">
            HARGA TRANSPARAN · SEKALI BAYAR
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl text-[#1C1B19]">
            Sesuaikan kapasitas roll acaramu
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] max-w-lg mx-auto">
            Geser selektor tamu di bawah kamera disposable untuk melihat kapasitas, jatah
            24 ekspose per tamu, dan harga paket.
          </p>
        </div>

        <div data-testid="pricing-camera" className="relative mx-auto w-full max-w-[38rem]">
          <div className="flex items-end justify-between px-8 sm:px-12 -mb-1 relative z-10">
            <div className="w-14 h-3.5 rounded-t-lg bg-[#B83A2D] border-x border-t border-[#9E3024] shadow-sm" />
            <div className="w-20 h-3.5 rounded-t-md bg-[#2A2520] overflow-hidden flex items-center border-x border-t border-black/40">
              <div
                className="flex gap-1.5 transition-transform duration-500 ease-out px-1"
                style={{ transform: `translateX(-${selectedIndex * 12}px)` }}
              >
                {Array.from({ length: 18 }).map((_, idx) => (
                  <span
                    key={idx}
                    className="w-1.5 h-2.5 bg-[#4B443C] rounded-[1px] shrink-0"
                  />
                ))}
              </div>
            </div>
          </div>

          <div
            className={`relative rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-b ${cameraShellTone} border-2 p-5 sm:p-8 shadow-2xl transition-colors duration-500`}
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-current/10">
              <div className="flex items-center gap-2.5">
                <span className="font-serif font-bold text-xl tracking-tight">
                  kuma
                  <span className={selectedIndex >= 5 ? 'text-amber-200' : 'text-[#B83A2D]'}>
                    .
                  </span>
                </span>
                <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-current/10 uppercase tracking-wider font-bold">
                  {activePkg.name}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-[#2A2520] px-3 py-1.5 rounded-xl shadow-inner border border-black/40">
                  <span className="font-mono text-[9px] text-[#A8A29E] uppercase">
                    EXP
                  </span>
                  <div className="bg-[#463F37] px-2 py-0.5 rounded text-xs sm:text-sm">
                    <OdometerDigits value="24" />
                  </div>
                </div>
                <div className="w-11 h-7 rounded-lg bg-[#1C1B19] border-2 border-[#57534E] shadow-inner flex items-center justify-center">
                  <div className="w-4 h-3 rounded-sm bg-sky-200/20 border border-white/20" />
                </div>
              </div>
            </div>

            <div
              className={`mt-5 rounded-2xl p-5 sm:p-6 text-center space-y-4 border ${
                isDarkCamera
                  ? 'bg-black/25 border-white/15'
                  : 'bg-[#F7F4EF]/90 border-[#DFD9CE]'
              }`}
            >
              <div>
                <p
                  data-testid="pricing-guests"
                  className="font-serif text-4xl sm:text-6xl font-bold leading-none tracking-tight"
                >
                  {isUnlimited ? 'Unlimited' : activePkg.maxGuests}
                </p>
                <p className="mt-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] opacity-70">
                  {isUnlimited
                    ? 'Kapasitas Tamu Tanpa Batas'
                    : 'Kapasitas Perangkat Tamu'}
                </p>
              </div>

              <ol className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
                {[
                  { num: '1', label: 'Scan QR', sub: 'Tanpa App' },
                  { num: '2', label: '24 Jepretan', sub: 'Filter Film' },
                  { num: '3', label: 'Kuma Vault', sub: 'Arsip HD' },
                ].map((item) => (
                  <li
                    key={item.num}
                    className={`relative rounded-xl p-2.5 sm:p-3 flex flex-col items-center justify-center ${
                      isDarkCamera ? 'bg-white/10' : 'bg-[#1C1B19]/[0.06]'
                    }`}
                  >
                    <span className="absolute left-2 top-2 w-4 h-4 rounded-full bg-[#B83A2D] text-[#F7F4EF] font-mono text-[9px] font-bold flex items-center justify-center">
                      {item.num}
                    </span>
                    <span className="mt-2 font-semibold text-xs sm:text-sm">
                      {item.label}
                    </span>
                    <span className="font-mono text-[9px] opacity-70 mt-0.5">
                      {item.sub}
                    </span>
                  </li>
                ))}
              </ol>

              <div className="pt-2 border-t border-current/10 flex flex-col sm:flex-row items-center justify-between gap-2">
                <div className="text-center sm:text-left">
                  <span className="font-mono text-[10px] uppercase opacity-70 block">
                    Total Investasi Acara
                  </span>
                  <span className="font-serif text-2xl sm:text-3xl font-bold">
                    Rp {activePkg.price.toLocaleString('id-ID')}
                  </span>
                </div>
                <span className="font-mono text-[10px] px-3 py-1 rounded-full bg-[#B83A2D]/15 text-[#B83A2D] font-bold">
                  {isUnlimited
                    ? 'UNLIMITED PHOTO VAULT'
                    : `HINGGA ${(activePkg.maxGuests * 24).toLocaleString('id-ID')} FOTO HD`}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-xl mx-auto bg-[#F7F4EF] border border-[#DFD9CE] rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="space-y-2">
            <div className="flex justify-between font-mono text-[11px] text-[#57534E]">
              <span>Geser Jumlah Tamu</span>
              <span className="font-bold text-[#1C1B19]">
                {isUnlimited ? 'Unlimited Tamu' : `${activePkg.maxGuests} Tamu`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={paidPackages.length - 1}
              step={1}
              value={selectedIndex}
              onChange={(e) => setSelectedIndex(Number(e.target.value))}
              className="w-full accent-[#B83A2D] cursor-pointer"
            />
            <div className="flex justify-between font-mono text-[10px] text-[#57534E]">
              {paidPackages.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`px-1 py-0.5 rounded transition ${
                    idx === selectedIndex
                      ? 'font-bold text-[#B83A2D]'
                      : 'hover:text-[#1C1B19]'
                  }`}
                >
                  {p.maxGuests >= 999999 ? '∞' : p.maxGuests}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href={`/create?tier=${activePkg.id}`}
              className="w-full py-3.5 px-5 rounded-full bg-[#B83A2D] hover:bg-[#9E3024] text-[#F7F4EF] font-semibold text-xs sm:text-sm text-center transition shadow-md"
            >
              Pilih Paket Ini →
            </Link>
            <Link
              href="/create"
              className="w-full py-3.5 px-5 rounded-full bg-[#EFECE6] hover:bg-[#E4DFD5] border border-[#DFD9CE] text-[#1C1B19] font-semibold text-xs sm:text-sm text-center transition"
            >
              Coba Gratis Dulu (5 Tamu)
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}