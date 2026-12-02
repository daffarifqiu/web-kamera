import React from 'react';
import Link from 'next/link';
import { KumaLogo } from '@/components/KumaLogo';
import { KumaHeroMorph } from '@/components/landing/KumaHeroMorph';
import { KumaTunnelSteps } from '@/components/landing/KumaTunnelSteps';
import { KumaPricingCameraDeck } from '@/components/landing/KumaPricingCameraDeck';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] selection:bg-[#B83A2D] selection:text-[#F7F4EF]">
      {/* NAVBAR */}
      <header className="fixed top-0 inset-x-0 z-50 bg-[#F7F4EF]/85 backdrop-blur-md border-b border-[#DFD9CE]/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            <KumaLogo className="h-7 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-mono uppercase tracking-wider text-[#57534E]">
            <a href="#cara-kerja" className="hover:text-[#1C1B19] transition">
              Cara Kerja
            </a>
            <a href="#harga" className="hover:text-[#1C1B19] transition">
              Harga
            </a>
            <a href="#faq" className="hover:text-[#1C1B19] transition">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="px-3.5 py-2 rounded-full text-xs font-semibold text-[#57534E] hover:text-[#1C1B19] transition"
            >
              Masuk Host
            </Link>
            <Link
              href="/create"
              className="px-4 py-2 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition shadow-sm"
            >
              Buat Event
            </Link>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main>
        <KumaHeroMorph />
        <KumaTunnelSteps />
        <KumaPricingCameraDeck />

        {/* FAQ RINGKAS */}
        <section id="faq" className="py-16 sm:py-20 px-4 max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B83A2D] font-bold">
              PERTANYAAN UMUM
            </span>
            <h2 className="font-serif text-3xl text-[#1C1B19]">
              Hal yang sering ditanyakan
            </h2>
          </div>

          <div className="space-y-3">
            {[
              {
                q: 'Apakah tamu harus mengunduh aplikasi terlebih dahulu?',
                a: 'Tidak perlu. Tamu cukup memindai QR Code dari kamera bawaan HP (iOS maupun Android), dan kamera disposable kuma. langsung terbuka di browser.',
              },
              {
                q: 'Berapa jatah foto untuk setiap tamu?',
                a: 'Setiap tamu mendapat 1 roll berisi 24 ekspose, persis seperti kamera disposable analog klasik agar setiap jepretan terasa lebih bermakna.',
              },
              {
                q: 'Bagaimana cara mengunduh semua foto setelah acara selesai?',
                a: 'Kamu bisa membuka Kuma Vault di Dashboard Host kapan saja sesuai jadwal reveal yang diatur, lalu mengunduh foto pilihan atau seluruh arsip sekaligus dalam format ZIP kualitas HD.',
              },
            ].map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl bg-[#EFECE6]/70 border border-[#DFD9CE] p-5 open:bg-[#EFECE6] transition"
              >
                <summary className="font-semibold text-sm sm:text-base cursor-pointer list-none flex items-center justify-between gap-4">
                  <span>{item.q}</span>
                  <span className="font-mono text-[#B83A2D] text-lg group-open:rotate-45 transition-transform">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#DFD9CE] bg-[#EFECE6]/50 py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <KumaLogo className="h-6 w-auto" />
            <span className="text-xs text-[#57534E]">
              · Disposable Camera untuk Momen Spesial
            </span>
          </div>
          <p className="font-mono text-[11px] text-[#57534E]">
            © 2026 kuma. Dibuat dengan hangat di Salatiga.
          </p>
        </div>
      </footer>
    </div>
  );
}