import React from 'react';
import Link from 'next/link';
import { KumaHeroMorph } from '@/components/landing/KumaHeroMorph';
import { KumaTunnelSteps } from '@/components/landing/KumaTunnelSteps';
import { KumaPricingCameraDeck } from '@/components/landing/KumaPricingCameraDeck';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#1C1B19]">
      {/* Sticky Top Navbar */}
      <header className="fixed top-0 inset-x-0 z-40 bg-[#F7F4EF]/85 backdrop-blur-md border-b border-[#DFD9CE]/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link className="flex items-center gap-2 font-bold text-xl tracking-tight" href="/">
            <span className="w-7 h-7 rounded-full bg-[#1C1B19] text-[#F7F4EF] flex items-center justify-center font-mono text-xs">
              k.
            </span>
            <span>
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
          </Link>

          <nav className="flex items-center gap-4 sm:gap-7 text-xs sm:text-sm font-medium text-[#57534E]">
            <a href="#cara-kerja" className="hover:text-[#1C1B19] transition">
              Cara Kerja
            </a>
            <a href="#harga" className="hover:text-[#1C1B19] transition">
              Harga
            </a>
            <Link className="px-4 py-2 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition" href="/create">
              Buat Acara
            </Link>
          </nav>
        </div>
      </header>

      {/* 1. Hero Camera-to-Logo Morph + 3 Floating Interactive Phones */}
      <KumaHeroMorph/>

      {/* 2. Sticky 3D Z-Axis Tunnel Steps (Empat Langkah) */}
      <KumaTunnelSteps/>

      {/* 3. Interactive Disposable Camera Pricing Deck + Odometer */}
      <KumaPricingCameraDeck/>

      {/* Footer */}
      <footer className="py-10 px-4 border-t border-[#DFD9CE] bg-[#F7F4EF] text-center space-y-2">
        <p className="font-serif font-bold text-lg">
          kuma<span className="text-[#B83A2D]">.</span>
        </p>
        <p className="font-mono text-[11px] text-[#57534E]">
          24 Ekspose Analog Digital · Dibuat dengan hangat di Salatiga
        </p>
      </footer>
    </div>
  );
}