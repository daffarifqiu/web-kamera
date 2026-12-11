'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { KumaLogo } from '@/components/KumaLogo';
import { twoFactor } from '@/lib/auth-client';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '600', '700', '800'] });

export default function TwoFactorVerifyPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await twoFactor.verifyTotp({
        code: code.replace(/\s+/g, ''),
      });

      if (res.error) {
        setError('Kode autentikator salah atau sudah kedaluwarsa.');
        setLoading(false);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Gagal memverifikasi kode 2FA.');
      setLoading(false);
    }
  };

  return (
    <div
      className={`${jakarta.className} min-h-svh bg-[#F5F1EA] text-[#24231e] flex items-center justify-center p-5`}
    >
      <div className="w-full max-w-sm rounded-4xl bg-[#FAF7F2] border border-[#E5DEC9] p-8 shadow-xl space-y-6 text-center">
        <KumaLogo className="h-7 w-auto mx-auto" />

        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold">Verifikasi 2 Langkah</h1>
          <p className="text-xs text-[#6B665E] leading-relaxed">
            Masukkan 6 digit kode dari aplikasi Google Authenticator atau Authy kamu.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-red-50 text-[#A03E2D] text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            className="w-full py-3.5 px-4 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-center text-2xl font-extrabold tracking-[0.4em] focus:outline-none focus:border-[#A03E2D]"
          />

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="w-full py-3.5 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition disabled:opacity-40 cursor-pointer"
          >
            {loading ? 'Memverifikasi...' : 'Konfirmasi Kode →'}
          </button>
        </form>
      </div>
    </div>
  );
}