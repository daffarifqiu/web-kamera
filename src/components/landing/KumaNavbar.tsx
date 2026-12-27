'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KumaLogo } from '@/components/KumaLogo';
import { useSession, signOut } from '@/lib/auth-client';

export function KumaNavbar() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const current =
      document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    setTheme(current);
  }, []);

  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = theme === 'light' ? 'dark' : 'light';
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const applyTheme = () => {
      setTheme(next);
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('kuma_theme', next);
      } catch {}
    };

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyTheme();
      return;
    }

    const transition = doc.startViewTransition(() => {
      applyTheme();
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 620,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  };

  const user = session?.user as { email?: string; name?: string; role?: string } | undefined;
  const isOwner = user?.role === 'admin';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setMobileMenuOpen(false);
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 bg-[#F7F4EF]/85 backdrop-blur-xl border-b border-[#E6DDD2]/85 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Kiri: Logo kuma. adaptif */}
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center shrink-0"
          >
            <KumaLogo className="h-7 w-auto" />
          </Link>

          {/* Tengah (Desktop): Cara Kerja, Harga, Pusat Bantuan */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-mono uppercase tracking-wider text-[#57534E]">
            <Link href="/cara-kerja" className="hover:text-[#AD5D4E] transition">
              Cara Kerja
            </Link>
            <a href="#harga" className="hover:text-[#AD5D4E] transition">
              Harga
            </a>
            <Link href="/bantuan" className="hover:text-[#AD5D4E] transition">
              Pusat Bantuan
            </Link>
          </nav>

          {/* Kanan: Toggle Tema + Auth CTA + Tombol Menu Mobile Neumorphic */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Toggle Light/Dark Mode dengan Circular Ripple */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Aktifkan Dark Mode' : 'Aktifkan Light Mode'}
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm transition-transform active:scale-90 cursor-pointer ${
                theme === 'light'
                  ? 'bg-[#F3EDE4] text-[#1C1B19] shadow-[3px_3px_7px_#DDD4C7,-3px_-3px_7px_#FFFFFF] hover:text-[#AD5D4E]'
                  : 'bg-[#1E1C19] text-[#F3EFE8] border border-[#322F29] hover:border-[#AD5D4E]'
              }`}
            >
              {theme === 'light' ? '☾' : '☀'}
            </button>

            {!isPending && user ? (
              <>
                <Link
                  href={isOwner ? '/kuma-ops-94x7' : '/dashboard'}
                  className="px-3 sm:px-3.5 py-2 rounded-full text-xs font-semibold text-[#1C1B19] hover:bg-[#EFECE6] transition"
                >
                  {isOwner ? 'Founder HQ' : 'Dashboard'}
                </Link>
                <Link
                  href="/register?next=%2Fcreate"
                  className="px-3.5 sm:px-4 py-2 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs font-bold transition shadow-xs"
                >
                  + Buat
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="hidden sm:inline-flex px-3 py-2 rounded-full border border-[#E6DDD2] hover:border-[#AD5D4E] text-xs font-medium text-[#57534E] hover:text-[#AD5D4E] transition disabled:opacity-50"
                >
                  {loggingOut ? '...' : 'Keluar'}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 sm:px-3.5 py-2 rounded-full text-xs font-semibold text-[#57534E] hover:text-[#1C1B19] transition"
                >
                  Masuk
                </Link>
                <Link
                  href="/register?next=/create"
                  className="px-3.5 sm:px-4 py-2 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs font-bold transition shadow-xs"
                >
                  Mulai Gratis
                </Link>
              </>
            )}

            {/* Tombol Hamburger Neumorphic (Khusus Mobile) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Buka Menu Navigasi"
              aria-expanded={mobileMenuOpen}
              className={`md:hidden w-10 h-10 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                theme === 'light'
                  ? mobileMenuOpen
                    ? 'bg-[#EFE8DD] shadow-[inset_3px_3px_6px_#D9CFC0,inset_-3px_-3px_6px_#FFFFFF]'
                    : 'bg-[#F3EDE4] shadow-[4px_4px_9px_#DDD4C7,-4px_-4px_9px_#FFFFFF]'
                  : 'bg-[#1E1C19] border border-[#322F29]'
              }`}
            >
              <span
                className={`w-4 h-[2px] rounded-full bg-current transition-transform duration-300 ${
                  mobileMenuOpen ? 'translate-y-[4px] rotate-45' : ''
                }`}
              />
              <span
                className={`w-4 h-[2px] rounded-full bg-current transition-transform duration-300 ${
                  mobileMenuOpen ? '-translate-y-[4px] -rotate-45' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* PANEL MENU NEUMORPHIC MOBILE */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden pt-16 bg-black/45 backdrop-blur-xs">
          <div
            className={`mx-4 mt-3 rounded-[30px] p-6 space-y-6 transition-all ${
              theme === 'light'
                ? 'bg-[#F3EDE4] text-[#1C1B19] shadow-[12px_12px_28px_rgba(28,27,25,0.2),-6px_-6px_18px_rgba(255,255,255,0.85)] border border-white/70'
                : 'bg-[#1A1816] text-[#F3EFE8] border border-[#2E2B26] shadow-2xl'
            }`}
          >
            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold px-1">
                JELAJAHI KUMA.
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                {[
                  {
                    href: '/cara-kerja',
                    title: 'Cara Kerja',
                    sub: 'Simulasi 4 langkah dari QR hingga Galeri Kuma',
                  },
                  {
                    href: '/#harga',
                    title: 'Harga Paket',
                    sub: 'Sekali bayar mulai kapasitas 10 hingga Unlimited tamu',
                  },
                  {
                    href: '/bantuan',
                    title: 'Pusat Bantuan',
                    sub: 'Panduan cetak kartu QR, unduh ZIP & tips hari-H',
                  },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`p-4 rounded-2xl flex items-center justify-between transition ${
                      theme === 'light'
                        ? 'bg-[#F3EDE4] shadow-[5px_5px_11px_#DDD4C7,-5px_-5px_11px_#FFFFFF]'
                        : 'bg-[#22201D] border border-[#2E2B26]'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm">{item.title}</p>
                      <p className="text-[11px] text-[#78716C] mt-0.5">{item.sub}</p>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-[#AD5D4E]/12 text-[#AD5D4E] flex items-center justify-center text-xs font-bold shrink-0">
                      ↗
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl flex items-center justify-between ${
                theme === 'light'
                  ? 'bg-[#EFE8DD]/80 shadow-[inset_4px_4px_9px_#D9CFC0,inset_-4px_-4px_9px_#FFFFFF]'
                  : 'bg-[#141311] border border-[#2E2B26]'
              }`}
            >
              <div>
                <p className="text-xs font-bold">Tampilan Layar</p>
                <p className="text-[11px] text-[#78716C]">
                  {theme === 'light' ? 'Light Mode (Krem Hangat)' : 'Dark Mode (Obsidian)'}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-4 py-2 rounded-full bg-[#AD5D4E] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                {theme === 'light' ? '☾ Mode Gelap' : '☀ Mode Terang'}
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#78716C] font-bold px-1">
                IKUTI KAMI
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Instagram', href: 'https://instagram.com' },
                  { label: 'TikTok', href: 'https://tiktok.com' },
                  { label: 'WhatsApp', href: 'https://wa.me' },
                ].map((soc) => (
                  <a
                    key={soc.label}
                    href={soc.href}
                    target="_blank"
                    rel="noreferrer"
                    className={`py-2.5 px-3 rounded-xl text-center text-xs font-bold transition ${
                      theme === 'light'
                        ? 'bg-[#F3EDE4] text-[#1C1B19] shadow-[4px_4px_9px_#DDD4C7,-4px_-4px_9px_#FFFFFF] hover:text-[#AD5D4E]'
                        : 'bg-[#22201D] text-[#F3EFE8] border border-[#2E2B26]'
                    }`}
                  >
                    {soc.label}
                  </a>
                ))}
              </div>
            </div>

            {!isPending && user && (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full py-3 rounded-full border border-[#AD5D4E]/40 text-xs font-bold text-[#AD5D4E]"
              >
                {loggingOut ? 'Keluar...' : 'Keluar dari Akun'}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}