'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthSplitLayout } from '@/components/workspace/AuthSplitLayout';
import { twoFactor } from '@/lib/auth-client';

type VerifyMode = 'app-code' | 'backup-code';

interface TwoFactorClientProps {
  nextPath: string;
}

export function TwoFactorClient({ nextPath }: TwoFactorClientProps) {
  const router = useRouter();
  const [mode, setMode] = useState<VerifyMode>('app-code');
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSwitchMode = (nextMode: VerifyMode) => {
    setMode(nextMode);
    setCode('');
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleaned = mode === 'app-code' ? code.replace(/\D/g, '') : code.trim();
    if (mode === 'app-code' && cleaned.length !== 6) {
      setErrorMessage('Masukkan 6 digit angka dari aplikasi Authenticator kamu.');
      return;
    }
    if (mode === 'backup-code' && cleaned.length < 4) {
      setErrorMessage('Masukkan kode cadangan yang valid.');
      return;
    }

    setLoading(true);
    try {
      const res =
        mode === 'app-code'
          ? await twoFactor.verifyTotp({ code: cleaned, trustDevice })
          : await twoFactor.verifyBackupCode({ code: cleaned, trustDevice });

      if (res?.error) {
        if (res.error.status === 429) {
          setErrorMessage(
            'Terlalu banyak percobaan. Tunggu sekitar 1 menit lalu coba lagi.'
          );
        } else {
          setErrorMessage(
            mode === 'app-code'
              ? 'Kode 6 digit tidak cocok atau sudah berganti. Cek aplikasi Authenticator lalu coba lagi.'
              : 'Kode cadangan tidak cocok atau sudah pernah dipakai.'
          );
        }
        setLoading(false);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setErrorMessage('Koneksi sedang bermasalah. Coba ulangi beberapa saat lagi.');
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      collageHeadline="Satu langkah lagi menjaga acaramu."
      exposureCounter="2FA CHECK"
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
            Verifikasi dua langkah
          </h1>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            {mode === 'app-code'
              ? 'Buka aplikasi Authenticator di HP kamu (misalnya Google Authenticator), lalu ketik 6 angka yang muncul.'
              : 'Ketik salah satu kode cadangan yang kamu simpan saat mengaktifkan keamanan dua langkah.'}
          </p>
        </div>

        {/* Pilihan metode kode */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EFE8DD] dark:bg-[#221F1B] border border-[#E6DDD2] dark:border-[#2E2B26]">
          <button
            type="button"
            onClick={() => handleSwitchMode('app-code')}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition cursor-pointer ${
              mode === 'app-code'
                ? 'bg-[#FFFDF9] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] shadow-sm'
                : 'text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA]'
            }`}
          >
            Kode 6 digit
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('backup-code')}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition cursor-pointer ${
              mode === 'backup-code'
                ? 'bg-[#FFFDF9] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] shadow-sm'
                : 'text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA]'
            }`}
          >
            Kode cadangan
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl px-4 py-3 text-sm border bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A] leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="kuma-2fa-code"
              className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
            >
              {mode === 'app-code' ? 'Kode 6 digit' : 'Kode cadangan'}
            </label>
            <input
              id="kuma-2fa-code"
              type="text"
              required
              autoFocus
              inputMode={mode === 'app-code' ? 'numeric' : 'text'}
              autoComplete={mode === 'app-code' ? 'one-time-code' : 'off'}
              maxLength={mode === 'app-code' ? 6 : 32}
              value={code}
              onChange={(e) => {
                const raw = e.target.value;
                setCode(mode === 'app-code' ? raw.replace(/\D/g, '').slice(0, 6) : raw);
              }}
              placeholder={mode === 'app-code' ? '123456' : 'Contoh: abcd-1234'}
              className={`w-full h-12 px-4 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition ${
                mode === 'app-code'
                  ? 'font-mono text-xl tracking-[0.35em] text-center'
                  : 'font-mono text-base tracking-wide'
              }`}
            />
          </div>

          <label className="flex items-start gap-2.5 text-sm text-[#57534E] dark:text-[#B5AEA4] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#AD5D4E] rounded cursor-pointer"
            />
            <span>Percayai perangkat ini agar tidak diminta kode lagi dalam beberapa waktu.</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Memeriksa kode...' : 'Lanjutkan'}
          </button>
        </form>

        <div className="pt-1">
          <Link
            href="/login"
            className="text-sm font-medium text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA] transition"
          >
            ← Kembali ke halaman Masuk
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}