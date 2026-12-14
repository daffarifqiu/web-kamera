'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { KumaLogo } from '@/components/KumaLogo';
import { HELP_ARTICLES } from '@/lib/bantuan-articles';

type FilterTab = 'all' | 'host' | 'guest' | 'billing';

export default function PusatBantuanPage() {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const filteredArticles = useMemo(() => {
    return HELP_ARTICLES.filter((item) => {
      const matchCategory = activeTab === 'all' || item.category === activeTab;
      if (!matchCategory) return false;

      const q = query.trim().toLowerCase();
      if (!q) return true;

      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.heroSummary.toLowerCase().includes(q) ||
        item.steps.some(
          (s) =>
            s.title.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)
        )
      );
    });
  }, [query, activeTab]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F7F4EF] via-[#FAF7F3] to-[#F3ECE3] text-[#1C1B19] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-xl border-b border-[#E6DDD2]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center group">
            <KumaLogo className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-[1.03]" />
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              href="/"
              className="text-xs font-semibold text-[#57534E] hover:text-[#1C1B19] transition"
            >
              Beranda
            </Link>
            <Link
              href="/create"
              className="px-4 py-2 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs font-bold transition shadow-xs"
            >
              Buat Acara
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
        {/* Hero Pusat Bantuan */}
        <section className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-[#E6DDD2] p-7 sm:p-12 shadow-[0_24px_60px_-20px_rgba(173,93,78,0.14)] overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#AD5D4E]/[0.12] blur-3xl"
          />

          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#AD5D4E] font-bold block">
              PUSAT BANTUAN KUMA.
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
              Ada yang bisa kami bantu biar acaramu makin lancar?
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              Panduan praktis buat tuan rumah maupun tamu—mulai dari cara kerja kamera 24 ekspose, cetak kartu QR, sampai unduh semua foto HD di Galeri Kuma.
            </p>

            {/* Search Input */}
            <div className="pt-2">
              <div className="flex items-center bg-[#FAF7F2] border border-[#DFD6C9] focus-within:border-[#AD5D4E] focus-within:bg-white rounded-2xl px-4 py-3.5 shadow-xs transition">
                <span className="text-sm text-[#8C857B] mr-3">🔍</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari panduan... misal: kartu QR, unduh ZIP, QRIS, Galeri Kuma"
                  className="w-full bg-transparent text-xs sm:text-sm font-medium text-[#1C1B19] placeholder:text-[#9E978D] outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="text-xs font-mono text-[#78716C] hover:text-[#1C1B19] ml-2 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Filter Kategori */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DDD2] pb-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all', label: 'Semua Panduan (7)' },
                { id: 'host', label: 'Untuk Tuan Rumah' },
                { id: 'guest', label: 'Untuk Tamu' },
                { id: 'billing', label: 'Pembayaran & Akun' },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as FilterTab)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] shadow-xs'
                        : 'bg-white/80 text-[#57534E] border border-[#E6DDD2] hover:border-[#AD5D4E] hover:text-[#1C1B19]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <span className="font-mono text-[11px] text-[#78716C]">
              Menampilkan {filteredArticles.length} topik
            </span>
          </div>

          {/* Grid Kartu Panduan */}
          {filteredArticles.length === 0 ? (
            <div className="rounded-3xl bg-white/80 border border-[#E6DDD2] p-10 text-center space-y-3">
              <p className="font-serif text-2xl text-[#1C1B19]">
                Topik &ldquo;{query}&rdquo; belum ketemu
              </p>
              <p className="text-xs sm:text-sm text-[#57534E]">
                Coba kata kunci lain seperti &ldquo;QR&rdquo;, &ldquo;ZIP&rdquo;, atau &ldquo;QRIS&rdquo;, atau reset pencarian.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveTab('all');
                }}
                className="px-5 py-2.5 rounded-full bg-[#AD5D4E] text-white text-xs font-bold cursor-pointer"
              >
                Tampilkan Semua Panduan
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredArticles.map((article) => (
                <Link
                  key={article.slug}
                  href={`/bantuan/${article.slug}`}
                  className="group rounded-[28px] bg-white/85 backdrop-blur-xl border border-[#E6DDD2] hover:border-[#AD5D4E] p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-[0_18px_40px_-18px_rgba(173,93,78,0.12)]"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full bg-[#AD5D4E]/12 text-[#AD5D4E]">
                        {article.badge}
                      </span>
                      <span className="w-8 h-8 rounded-full bg-[#FAF7F2] border border-[#E6DDD2] group-hover:bg-[#AD5D4E] group-hover:text-white group-hover:border-[#AD5D4E] flex items-center justify-center text-xs transition-colors">
                        ↗
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h2 className="font-serif text-xl sm:text-2xl leading-snug text-[#1C1B19] group-hover:text-[#AD5D4E] transition-colors">
                        {article.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                        {article.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 mt-6 border-t border-[#EDE6DC] flex items-center justify-between font-mono text-[10px] text-[#78716C]">
                    <span>{article.categoryLabel}</span>
                    <span>{article.readTime}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Bottom Support Banner */}
        <section className="rounded-[28px] bg-[#1C1B19] text-[#F7F4EF] p-7 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#F5DFD6] font-bold">
              BUTUH BANTUAN LANGSUNG?
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl">
              Tim kuma. siap nemenin persiapan acaramu
            </h3>
            <p className="text-xs sm:text-sm text-[#D6D3D1] leading-relaxed">
              Punya pertanyaan khusus soal kapasitas tamu besar, custom kartu meja, atau kendala di hari-H? Langsung sapa tim kami.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/create"
              className="px-6 py-3.5 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs sm:text-sm font-bold transition"
            >
              Coba Buat Acara Gratis →
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E6DDD2] bg-[#EFECE6]/50 py-8 px-5 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <div className="flex items-center gap-3">
            <KumaLogo className="h-5 w-auto" />
            <span>· Pusat Bantuan &amp; Panduan Acara</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/" className="hover:text-[#1C1B19]">
              Beranda
            </Link>
            <Link href="/cara-kerja" className="hover:text-[#1C1B19]">
              Cara Kerja
            </Link>
            <Link href="/create" className="hover:text-[#1C1B19]">
              Buat Acara
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}