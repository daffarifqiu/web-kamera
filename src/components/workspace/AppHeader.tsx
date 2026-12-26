'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BRAND_CONFIG } from '@/lib/kuma-pricing';
import { signOut } from '@/lib/auth-client';
import { getKumaCopy, type KumaLocale } from '@/lib/kuma-copy';
import { useKumaLocale } from '@/lib/kuma-locale';

export interface HeaderUser {
  name?: string | null;
  email: string;
  role?: string | null;
}

export type WorkspaceNavKey = 'acara' | 'order' | 'ajak-teman' | 'settings';

interface AppHeaderProps {
  user: HeaderUser;
  activeNav?: WorkspaceNavKey;
  locale?: KumaLocale;
  onLocaleChange?: (next: KumaLocale) => void;
}

const NAV_ITEMS: { key: Exclude<WorkspaceNavKey, 'settings'>; idLabel: string; enLabel: string; href: string }[] = [
  { key: 'acara', idLabel: 'Acara', enLabel: 'Events', href: '/dashboard' },
  { key: 'order', idLabel: 'Order', enLabel: 'Orders', href: '/orders' },
  { key: 'ajak-teman', idLabel: 'Ajak Teman', enLabel: 'Invite', href: '/ajak-teman' },
];

export function AppHeader({ user, activeNav, locale: propLocale, onLocaleChange }: AppHeaderProps) {
  const { locale: storedLocale, setLocale: setStoredLocale } = useKumaLocale('id');
  const locale = propLocale ?? storedLocale;
  const copy = getKumaCopy(locale);
  const handleSelectLocale = (next: KumaLocale) => {
    setStoredLocale(next);
    onLocaleChange?.(next);
  };
  const router = useRouter();
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleToggleTheme = () => {
    const root = document.documentElement;
    const isDark = root.getAttribute('data-theme') === 'dark';
    const nextTheme = isDark ? 'light' : 'dark';
    root.setAttribute('data-theme', nextTheme);
    try {
      window.localStorage.setItem('kuma_theme', nextTheme);
    } catch {
      // Abaikan jika penyimpanan browser diblokir
    }
  };

  const handleSignOut = async () => {
    setLoggingOut(true);
    try {
      await signOut();
    } catch {
      // Tetap arahkan ke halaman masuk
    } finally {
      setMenuOpen(false);
      setLoggingOut(false);
      router.push('/login');
      router.refresh();
    }
  };

  const displayName = user.name?.trim() || user.email.split('@')[0] || 'Host';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF]/90 dark:bg-[#141311]/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 lg:gap-8 min-w-0">
          <Link
            href="/dashboard"
            className="font-serif italic font-bold text-2xl tracking-tight text-[#141311] dark:text-[#F5F1EA] hover:text-[#AD5D4E] dark:hover:text-[#E08A79] transition shrink-0"
          >
            {BRAND_CONFIG.name}
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`px-3.5 py-2 rounded-full text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#1A1916] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:text-[#141311]'
                      : 'text-[#57534E] dark:text-[#B5AEA4] hover:text-[#141311] dark:hover:text-[#F5F1EA] hover:bg-[#EFE8DD] dark:hover:bg-[#26231F]'
                  }`}
                >
                  {locale === 'en' ? item.enLabel : item.idLabel}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Tombol Kabar / Notifikasi */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setMenuOpen(false);
              }}
              aria-label="Kabar terbaru"
              aria-expanded={notifOpen}
              className="h-10 px-3 rounded-full border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] hover:border-[#AD5D4E] text-[#141311] dark:text-[#F5F1EA] flex items-center gap-1.5 text-sm font-medium transition cursor-pointer"
            >
              <svg
                aria-hidden="true"
                className="w-4 h-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span className="hidden sm:inline">Kabar</span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] shadow-lg p-4 space-y-2 z-50">
                <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                  Kabar Terbaru
                </p>
                <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
                  Belum ada kabar baru. Info pembayaran dan pengingat Hari H akan muncul di sini.
                </p>
              </div>
            )}
          </div>

          {/* Toggle Light / Dark Mode */}
                    <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center rounded-full border border-[#DFD6C9] dark:border-[#3A352E] bg-[#EFE9DF] dark:bg-[#22201C] p-0.5 text-[11px] font-semibold"
          >
            {(['id', 'en'] as const).map((code) => {
              const active = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSelectLocale(code)}
                  className={`px-2 py-0.5 rounded-full uppercase transition cursor-pointer ${
                    active
                      ? 'bg-[#181614] text-[#F7F4EF] dark:bg-[#F5F1EA] dark:text-[#181614]'
                      : 'text-[#6B665E] dark:text-[#A8A29E] hover:text-[#181614] dark:hover:text-[#F5F1EA]'
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Ganti tema terang atau gelap"
            className="w-10 h-10 rounded-full border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] hover:border-[#AD5D4E] text-[#141311] dark:text-[#F5F1EA] flex items-center justify-center transition cursor-pointer"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4 dark:hidden"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <svg
              aria-hidden="true"
              className="w-4 h-4 hidden dark:block"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </button>

          {/* Menu Akun */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Menu akun"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="h-10 pl-1.5 pr-3 rounded-full border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] hover:border-[#AD5D4E] flex items-center gap-2 transition cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-[#AD5D4E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initial}
              </span>
              <span className="hidden sm:inline text-sm font-medium text-[#141311] dark:text-[#F5F1EA] max-w-[120px] truncate">
                {displayName}
              </span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] shadow-lg py-2 z-50"
              >
                <div className="px-4 py-2.5 border-b border-[#EFE8DD] dark:border-[#2E2B26]">
                  <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA] truncate">
                    {displayName}
                  </p>
                  <p className="text-xs text-[#6B665E] dark:text-[#A8A29E] truncate">
                    {user.email}
                  </p>
                </div>

                <div className="py-1">
                  <Link
                    href="/settings/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm text-[#141311] dark:text-[#F5F1EA] hover:bg-[#F3EDE4] dark:hover:bg-[#26231F] transition"
                  >
                    Profil
                  </Link>
                  <Link
                    href="/settings/security"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm text-[#141311] dark:text-[#F5F1EA] hover:bg-[#F3EDE4] dark:hover:bg-[#26231F] transition"
                  >
                    Keamanan &amp; 2FA
                  </Link>
                </div>

                <div className="pt-1 border-t border-[#EFE8DD] dark:border-[#2E2B26]">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    disabled={loggingOut}
                    className="w-full text-left px-4 py-2.5 text-sm font-medium text-[#AD5D4E] dark:text-[#F09A8A] hover:bg-[#AD5D4E]/10 transition cursor-pointer disabled:opacity-60"
                  >
                    {loggingOut ? 'Keluar...' : 'Keluar'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navigasi ringkas untuk layar HP */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden border-t border-[#E6DDD2]/70 dark:border-[#2E2B26] px-4 py-2 flex items-center gap-2 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeNav === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`min-h-[38px] inline-flex items-center px-4 rounded-full text-sm font-medium whitespace-nowrap transition ${
                isActive
                  ? 'bg-[#1A1916] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:text-[#141311]'
                  : 'bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#E6DDD2] dark:border-[#2E2B26] text-[#57534E] dark:text-[#B5AEA4]'
              }`}
            >
              {locale === 'en' ? item.enLabel : item.idLabel}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}