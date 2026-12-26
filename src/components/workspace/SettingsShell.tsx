import React from 'react';
import Link from 'next/link';
import { AppHeader, type HeaderUser } from '@/components/workspace/AppHeader';
import { AppFooter } from '@/components/workspace/AppFooter';

export type SettingsTabKey = 'profile' | 'security';

interface SettingsShellProps {
  user: HeaderUser;
  activeTab: SettingsTabKey;
  title: string;
  description: string;
  children: React.ReactNode;
}

const SETTINGS_TABS: { key: SettingsTabKey; label: string; href: string }[] = [
  { key: 'profile', label: 'Profil', href: '/settings/profile' },
  { key: 'security', label: 'Keamanan & 2FA', href: '/settings/security' },
];

export function SettingsShell({
  user,
  activeTab,
  title,
  description,
  children,
}: SettingsShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] transition-colors">
      <AppHeader user={user} activeNav="settings" />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="space-y-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center text-sm font-medium text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA] transition"
          >
            ← Kembali ke Acara
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
            {title}
          </h1>
          <p className="text-sm sm:text-base text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            {description}
          </p>
        </div>

        <nav
          aria-label="Menu pengaturan akun"
          className="flex items-center gap-2 border-b border-[#E6DDD2] dark:border-[#2E2B26] pb-3 overflow-x-auto"
        >
          {SETTINGS_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={`min-h-[40px] inline-flex items-center px-4 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-[#1A1916] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:text-[#141311]'
                    : 'text-[#57534E] dark:text-[#B5AEA4] hover:bg-[#EFE8DD] dark:hover:bg-[#221F1B] hover:text-[#141311] dark:hover:text-[#F5F1EA]'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-6">{children}</div>
      </main>

      <AppFooter />
    </div>
  );
}