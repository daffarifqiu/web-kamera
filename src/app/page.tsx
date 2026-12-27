import React from 'react';
import Link from 'next/link';
import { KumaLogo } from '@/components/KumaLogo';
import { KumaNavbar } from '@/components/landing/KumaNavbar';
import { KumaHeroMorph } from '@/components/landing/KumaHeroMorph';
import { KumaHowItWorksCards } from '@/components/landing/KumaHowItWorksCards';
import { KumaPricingCameraDeck } from '@/components/landing/KumaPricingCameraDeck';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] selection:bg-[#B83A2D] selection:text-[#F7F4EF]">
      {/* NAVBAR */}<KumaNavbar />

      {/* MAIN CONTENT */}
      <main>
        <KumaHeroMorph />
        <KumaHowItWorksCards />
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
                a: 'Kamu bisa membuka Galeri Kuma di Dashboard Host kapan saja sesuai jadwal reveal yang diatur, lalu mengunduh foto pilihan atau seluruh arsip sekaligus dalam format ZIP kualitas HD.',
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

          <div className="text-center pt-4">
            <Link href="/bantuan" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/85 border border-[#E6DDD2] hover:border-[#AD5D4E] text-xs font-bold text-[#1C1B19] transition">
              <span>Buka Pusat Bantuan Lengkap</span>
              <span className="text-[#AD5D4E]">→</span>
            </Link>
          </div>
        </section>
        {/* CTA NEUMORPHIC PENUTUP */}
        <section className="py-16 sm:py-24 px-4 sm:px-8 max-w-5xl mx-auto">
          <div className="rounded-[36px] bg-[#F3EDE4] dark:bg-[#181614] p-8 sm:p-14 text-center shadow-[14px_14px_28px_#DCD3C5,-14px_-14px_28px_#FFFFFF] dark:shadow-[14px_14px_28px_#080706,-10px_-10px_24px_#25221F] border border-white/60 dark:border-white/5 transition-colors duration-300">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F3EDE4] dark:bg-[#181614] shadow-[inset_4px_4px_8px_#DCD3C5,inset_-4px_-4px_8px_#FFFFFF] dark:shadow-[inset_4px_4px_8px_#080706,inset_-4px_-4px_8px_#25221F] font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#AD5D4E] mb-5">
              <span>SIAP DALAM 2 MENIT</span>
            </div>

            <div className="max-w-2xl mx-auto space-y-4">
              <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[#1C1B19] dark:text-[#F5F1EA] leading-tight">
                Bikin acaramu makin hidup dari cerita para tamu.
              </h2>
              <p className="text-sm sm:text-base text-[#57534E] dark:text-[#B5AEA4] leading-relaxed">
                Cobain gratis buat 5 tamu pertama di <strong className="text-[#1C1B19] dark:text-[#F5F1EA]">kuma.</strong>—gampang disiapin, tanpa ribet instal aplikasi.
              </p>
            </div>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register?next=/create"
                className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-[#AD5D4E] hover:bg-[#994E40] active:scale-[0.98] text-white font-bold text-sm shadow-[6px_6px_14px_rgba(173,93,78,0.38),-4px_-4px_10px_rgba(255,255,255,0.65)] dark:shadow-[6px_6px_14px_rgba(0,0,0,0.6),-3px_-3px_8px_rgba(255,255,255,0.06)] transition"
              >
                <span>Mulai Buat Acara</span>
                <span>→</span>
              </Link>

              <Link
                href="/bantuan"
                className="inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-[#F3EDE4] dark:bg-[#181614] text-[#1C1B19] dark:text-[#F5F1EA] font-semibold text-sm shadow-[7px_7px_15px_#DCD3C5,-7px_-7px_15px_#FFFFFF] dark:shadow-[7px_7px_15px_#080706,-5px_-5px_12px_#25221F] active:shadow-[inset_4px_4px_8px_#DCD3C5,inset_-4px_-4px_8px_#FFFFFF] dark:active:shadow-[inset_4px_4px_8px_#080706,inset_-4px_-4px_8px_#25221F] transition"
              >
                <span>Pusat Bantuan</span>
              </Link>
            </div>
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