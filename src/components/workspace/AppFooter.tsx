import React from 'react';
import Link from 'next/link';
import { BRAND_CONFIG } from '@/lib/kuma-pricing';
import type { KumaLocale } from '@/lib/kuma-copy';

export function AppFooter({ locale = 'id' }: { locale?: KumaLocale }) {
  return (
    <footer className="border-t border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF] dark:bg-[#141311] mt-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#6B665E] dark:text-[#A8A29E]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-serif italic font-bold text-base text-[#141311] dark:text-[#F5F1EA]">
            {BRAND_CONFIG.name}
          </span>
          <span aria-hidden="true" className="opacity-40">·</span>
          <span>{locale === 'en' ? 'Analog-style guest camera for your event.' : 'Kamera analog tamu untuk acaramu.'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/dashboard" className="hover:text-[#141311] dark:hover:text-[#F5F1EA] transition">
            Acara
          </Link>
          <Link href="/orders" className="hover:text-[#141311] dark:hover:text-[#F5F1EA] transition">
            Order
          </Link>
          <Link href="/ajak-teman" className="hover:text-[#141311] dark:hover:text-[#F5F1EA] transition">
            Ajak Teman
          </Link>
          <Link href="/settings/profile" className="hover:text-[#141311] dark:hover:text-[#F5F1EA] transition">
            Profil
          </Link>
          <span className="font-mono text-xs text-[#8C857B] dark:text-[#7E786E]">
            {BRAND_CONFIG.copyright}
          </span>
        </div>
      </div>
    </footer>
  );
}