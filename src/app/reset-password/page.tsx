'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { KumaLogo } from '@/components/KumaLogo';
import { authClient } from '@/lib/auth-client';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '600', '700', '800'] });

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Tautan pemulihan tidak valid atau sudah kedaluwarsa.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Kata sandi baru minimal 8 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        newPassword,
        token,
      });

      if (res.error) {
        setError('Tautan sudah kedaluwarsa. Silakan minta tautan baru.');
        setLoading(false);
        return;
      }

      router.push('/login');
    } catch {
      setError('Gagal memperbarui kata sandi.');
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-4xl bg-[#FAF7F2] border border-[#E5DEC9] p-8 shadow-xl space-y-6">
      <KumaLogo className="h-7 w-auto mx-auto" />
      <div className="text-center space-y-1">
        <h1 className="text-2xl font-extrabold">Kata Sandi Baru</h1>
        <p className="text-xs text-[#6B665E]">
          Buat kata sandi baru minimal 8 karakter untuk mengamankan akunmu.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-red-50 text-[#A03E2D] text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleReset} className="space-y-4">
        <input
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Kata sandi baru (min. 8 karakter)"
          className="w-full px-4 py-3 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-sm focus:outline-none focus:border-[#A03E2D]"
        />
        <input
          type="password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Ulangi kata sandi baru"
          className="w-full px-4 py-3 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-sm focus:outline-none focus:border-[#A03E2D]"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition cursor-pointer"
        >
          {loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru →'}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div
      className={`${jakarta.className} min-h-svh bg-[#F5F1EA] text-[#24231e] flex items-center justify-center p-5`}
    >
      <Suspense fallback={<div className="text-sm text-[#6B665E]">Memuat...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}