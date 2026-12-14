import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KumaLogo } from '@/components/KumaLogo';
import { HELP_ARTICLES } from '@/lib/bantuan-articles';

export function generateStaticParams() {
  return HELP_ARTICLES.map((article) => ({
    slug: article.slug,
  }));
}

export default async function BantuanDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = HELP_ARTICLES.find((a) => a.slug === slug);

  if (!article) {
    notFound();
  }

  const relatedArticles = HELP_ARTICLES.filter((a) =>
    article.relatedSlugs.includes(a.slug)
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F7F4EF] via-[#FAF7F3] to-[#F3ECE3] text-[#1C1B19] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-xl border-b border-[#E6DDD2]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center group">
            <KumaLogo className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-[1.03]" />
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/bantuan"
              className="text-xs font-semibold text-[#57534E] hover:text-[#1C1B19] transition"
            >
              ← Semua Bantuan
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

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#78716C]"
        >
          <Link href="/" className="hover:text-[#1C1B19]">
            Beranda
          </Link>
          <span>/</span>
          <Link href="/bantuan" className="hover:text-[#1C1B19]">
            Pusat Bantuan
          </Link>
          <span>/</span>
          <span className="text-[#AD5D4E] font-bold">{article.categoryLabel}</span>
        </nav>

        {/* Article Header */}
        <header className="rounded-[32px] bg-white/85 backdrop-blur-xl border border-[#E6DDD2] p-7 sm:p-10 space-y-4 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.14)]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase px-3 py-1 rounded-full bg-[#AD5D4E]/12 text-[#AD5D4E]">
              {article.badge}
            </span>
            <span className="font-mono text-[11px] text-[#78716C]">
              · {article.readTime}
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
            {article.title}
          </h1>

          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-3xl">
            {article.heroSummary}
          </p>
        </header>

        {/* Langkah-Langkah Utama */}
        <section className="space-y-4">
          <h2 className="font-mono text-xs uppercase tracking-[0.22em] text-[#AD5D4E] font-bold">
            LANGKAH DEMI LANGKAH
          </h2>

          <div className="space-y-4">
            {article.steps.map((step) => (
              <div
                key={step.number}
                className="rounded-[26px] bg-white/85 backdrop-blur-xl border border-[#E6DDD2] p-6 sm:p-7 flex flex-col sm:flex-row gap-4 sm:gap-6 items-start shadow-xs"
              >
                <span className="w-11 h-11 rounded-2xl bg-[#1C1B19] text-[#F7F4EF] font-mono text-sm font-bold flex items-center justify-center shrink-0">
                  {step.number}
                </span>

                <div className="space-y-2 flex-1">
                  <h3 className="font-serif text-xl sm:text-2xl text-[#1C1B19]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                    {step.body}
                  </p>
                  {step.tip && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] text-xs text-[#1C1B19] flex items-start gap-2.5">
                      <span className="text-[#AD5D4E] font-bold shrink-0">✦ Tips:</span>
                      <span>{step.tip}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pro Tips Box */}
        {article.proTips.length > 0 && (
          <section className="rounded-[28px] bg-[#1C1B19] text-[#F7F4EF] p-6 sm:p-8 space-y-4">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#F5DFD6] font-bold block">
              BIAR MAKIN MAKSIMAL
            </span>
            <ul className="space-y-3">
              {article.proTips.map((tip, idx) => (
                <li
                  key={idx}
                  className="text-xs sm:text-sm text-[#E7E2DA] leading-relaxed flex items-start gap-3"
                >
                  <span className="w-5 h-5 rounded-full bg-[#AD5D4E] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    ✓
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* FAQ Spesifik Topik */}
        {article.faqs.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1B19]">
              Pertanyaan yang sering muncul
            </h2>
            <div className="space-y-3">
              {article.faqs.map((faq) => (
                <details
                  key={faq.q}
                  open
                  className="rounded-2xl bg-white/85 border border-[#E6DDD2] p-5 space-y-2"
                >
                  <summary className="font-bold text-sm sm:text-base cursor-pointer list-none flex items-center justify-between gap-4 text-[#1C1B19]">
                    <span>{faq.q}</span>
                    <span className="font-mono text-[#AD5D4E]">+</span>
                  </summary>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed pt-2 border-t border-[#EDE6DC]">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* Panduan Terkait */}
        {relatedArticles.length > 0 && (
          <section className="pt-4 border-t border-[#E6DDD2] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#1C1B19]">
                Baca panduan lainnya
              </h2>
              <Link
                href="/bantuan"
                className="font-mono text-xs font-bold text-[#AD5D4E] hover:underline"
              >
                Lihat Semua →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/bantuan/${rel.slug}`}
                  className="group rounded-2xl bg-white/85 border border-[#E6DDD2] hover:border-[#AD5D4E] p-5 space-y-2 transition"
                >
                  <span className="font-mono text-[9px] font-bold text-[#AD5D4E]">
                    {rel.badge}
                  </span>
                  <h3 className="font-serif text-lg leading-snug text-[#1C1B19] group-hover:text-[#AD5D4E] transition-colors">
                    {rel.title}
                  </h3>
                  <p className="text-xs text-[#57534E] line-clamp-2">
                    {rel.subtitle}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}