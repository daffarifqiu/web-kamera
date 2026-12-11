'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KumaLogo } from '@/components/KumaLogo';
import { useSession, signOut } from '@/lib/auth-client';

export function KumaNavbar() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);

  const user = session?.user as { email?: string; name?: string; role?: string } | undefined;

  const isOwner = user?.role === 'admin';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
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

        <div className="flex items-center gap-2 sm:gap-2.5">
          {!isPending && user ? (
            <>
              <Link
                href={isOwner ? '/kuma-ops-94x7' : '/dashboard'}
                className="px-3.5 py-2 rounded-full text-xs font-semibold text-[#1C1B19] hover:bg-[#EFECE6] transition"
              >
                {isOwner ? 'Founder HQ' : 'Dashboard'}
              </Link>
              <Link
                href="/create"
                className="px-4 py-2 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition shadow-sm"
              >
                + Buat Event
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="px-3 py-2 rounded-full border border-[#DFD9CE] hover:border-[#B83A2D] text-xs font-medium text-[#57534E] hover:text-[#B83A2D] transition disabled:opacity-50"
              >
                {loggingOut ? '...' : 'Keluar'}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3.5 py-2 rounded-full text-xs font-semibold text-[#57534E] hover:text-[#1C1B19] transition"
              >
                Masuk
              </Link>
              <Link
                href="/create"
                className="px-4 py-2 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition shadow-sm"
              >
                Mulai Gratis
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}