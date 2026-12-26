'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { authClient, twoFactor } from '@/lib/auth-client';

interface SecuritySettingsClientProps {
  hasPasswordAccount: boolean;
  initialTwoFactorEnabled: boolean;
}

type FeedbackState = { type: 'success' | 'error'; text: string } | null;

function extractTotpSecret(uri: string): string {
  try {
    const parsed = new URL(uri);
    return parsed.searchParams.get('secret') || '';
  } catch {
    const match = uri.match(/[?&]secret=([^&]+)/i);
    return match ? decodeURIComponent(match[1]) : '';
  }
}

export function SecuritySettingsClient({
  hasPasswordAccount,
  initialTwoFactorEnabled,
}: SecuritySettingsClientProps) {
  const router = useRouter();

  // State ubah kata sandi
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokeOthersOnChange, setRevokeOthersOnChange] = useState(true);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<FeedbackState>(null);

  // State 2FA
  const [isTwoFaEnabled, setIsTwoFaEnabled] = useState(initialTwoFactorEnabled);
  const [twoFaStage, setTwoFaStage] = useState<'idle' | 'setup' | 'disable' | 'regen'>('idle');
  const [twoFaPassword, setTwoFaPassword] = useState('');
  const [totpUri, setTotpUri] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaFeedback, setTwoFaFeedback] = useState<FeedbackState>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  // State sesi perangkat lain
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState<FeedbackState>(null);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      window.setTimeout(() => setCopiedLabel(null), 2000);
    } catch {
      setTwoFaFeedback({ type: 'error', text: 'Gagal menyalin. Silakan salin manual ya.' });
    }
  };

  const handleDownloadBackupCodes = () => {
    if (backupCodes.length === 0) return;
    const content = [
      'Kode Cadangan 2FA Akun kuma.',
      'Simpan di tempat aman. Tiap kode hanya bisa dipakai satu kali.',
      '',
      ...backupCodes,
      '',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kuma-kode-cadangan-2fa.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);

    if (newPassword.length < 8) {
      setPwFeedback({ type: 'error', text: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ type: 'error', text: 'Konfirmasi kata sandi baru belum cocok.' });
      return;
    }

    setPwLoading(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthersOnChange,
      });

      if (res?.error) {
        setPwFeedback({
          type: 'error',
          text:
            res.error.status === 429
              ? 'Terlalu banyak percobaan. Tunggu sekitar 1 menit lalu coba lagi.'
              : 'Kata sandi lama tidak cocok atau gagal diperbarui.',
        });
      } else {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwFeedback({
          type: 'success',
          text: revokeOthersOnChange
            ? 'Kata sandi berhasil diperbarui dan perangkat lain telah dikeluarkan.'
            : 'Kata sandi berhasil diperbarui.',
        });
      }
    } catch {
      setPwFeedback({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi beberapa saat lagi.',
      });
    } finally {
      setPwLoading(false);
    }
  };

  const handleStartEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaFeedback(null);
    setTwoFaLoading(true);

    try {
      const res = await twoFactor.enable({ password: twoFaPassword });
      const enableData = res?.data;
      if (res?.error || !enableData || enableData.method !== 'totp' || !enableData.totpURI) {
        setTwoFaFeedback({
          type: 'error',
          text:
            res?.error?.status === 429
              ? 'Terlalu banyak percobaan. Tunggu sekitar 1 menit lalu coba lagi.'
              : 'Kata sandi tidak cocok atau gagal menyiapkan 2FA.',
        });
        setTwoFaLoading(false);
        return;
      }

      const uri = enableData.totpURI;
      const secret = extractTotpSecret(uri);
      const dataUrl = await QRCode.toDataURL(uri, {
        width: 220,
        margin: 2,
        color: {
          dark: '#141311',
          light: '#FAF7F2',
        },
      });

      setTotpUri(uri);
      setManualSecret(secret);
      setQrDataUrl(dataUrl);
      setBackupCodes(enableData.backupCodes || []);
      setTwoFaPassword('');
      setVerifyCode('');
      setTwoFaStage('setup');
    } catch {
      setTwoFaFeedback({
        type: 'error',
        text: 'Gagal membuat kode QR 2FA. Coba ulangi lagi.',
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleVerifyEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaFeedback(null);

    const cleaned = verifyCode.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setTwoFaFeedback({ type: 'error', text: 'Masukkan 6 digit angka dari aplikasi Authenticator.' });
      return;
    }

    setTwoFaLoading(true);
    try {
      const res = await twoFactor.verifyTotp({ code: cleaned });
      if (res?.error) {
        setTwoFaFeedback({
          type: 'error',
          text: 'Kode 6 digit belum cocok atau sudah berganti. Cek kembali aplikasinya.',
        });
      } else {
        setIsTwoFaEnabled(true);
        setTwoFaStage('idle');
        setTotpUri('');
        setQrDataUrl('');
        setManualSecret('');
        setVerifyCode('');
        setTwoFaFeedback({
          type: 'success',
          text: 'Autentikasi dua langkah (2FA) aktif. Simpan kode cadangan di bawah di tempat aman.',
        });
        router.refresh();
      }
    } catch {
      setTwoFaFeedback({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi lagi.',
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaFeedback(null);
    setTwoFaLoading(true);

    try {
      const res = await twoFactor.disable({ password: twoFaPassword });
      if (res?.error) {
        setTwoFaFeedback({
          type: 'error',
          text: 'Kata sandi tidak cocok. 2FA belum dinonaktifkan.',
        });
      } else {
        setIsTwoFaEnabled(false);
        setTwoFaStage('idle');
        setTwoFaPassword('');
        setBackupCodes([]);
        setTwoFaFeedback({
          type: 'success',
          text: 'Autentikasi dua langkah (2FA) sudah dinonaktifkan.',
        });
        router.refresh();
      }
    } catch {
      setTwoFaFeedback({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi lagi.',
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleRegenBackupCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaFeedback(null);
    setTwoFaLoading(true);

    try {
      const res = await twoFactor.generateBackupCodes({ password: twoFaPassword });
      if (res?.error || !res?.data?.backupCodes) {
        setTwoFaFeedback({
          type: 'error',
          text: 'Kata sandi tidak cocok. Kode cadangan gagal diperbarui.',
        });
      } else {
        setBackupCodes(res.data.backupCodes);
        setTwoFaPassword('');
        setTwoFaStage('idle');
        setTwoFaFeedback({
          type: 'success',
          text: 'Kode cadangan baru sudah dibuat. Kode lama tidak berlaku lagi.',
        });
      }
    } catch {
      setTwoFaFeedback({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi lagi.',
      });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionFeedback(null);
    setSessionLoading(true);
    try {
      const res = await authClient.revokeOtherSessions();
      if (res?.error) {
        setSessionFeedback({
          type: 'error',
          text: 'Gagal mengeluarkan perangkat lain. Coba sebentar lagi.',
        });
      } else {
        setSessionFeedback({
          type: 'success',
          text: 'Semua perangkat lain berhasil dikeluarkan. Kamu tetap masuk di perangkat ini.',
        });
      }
    } catch {
      setSessionFeedback({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi lagi.',
      });
    } finally {
      setSessionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Ubah kata sandi */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
            Kata sandi
          </h2>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E]">
            Ganti kata sandi secara berkala untuk menjaga keamanan akun dan galeri acaramu.
          </p>
        </div>

        {pwFeedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm border leading-relaxed ${
              pwFeedback.type === 'error'
                ? 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {pwFeedback.text}
          </div>
        )}

        {hasPasswordAccount ? (
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <label
                htmlFor="kuma-pw-current"
                className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
              >
                Kata sandi saat ini
              </label>
              <input
                id="kuma-pw-current"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kuma-pw-new"
                className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
              >
                Kata sandi baru
              </label>
              <input
                id="kuma-pw-new"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kuma-pw-confirm"
                className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
              >
                Ulangi kata sandi baru
              </label>
              <input
                id="kuma-pw-confirm"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
              />
            </div>

            <label className="flex items-start gap-2.5 text-sm text-[#57534E] dark:text-[#B5AEA4] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={revokeOthersOnChange}
                onChange={(e) => setRevokeOthersOnChange(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#AD5D4E] rounded cursor-pointer"
              />
              <span>Keluar juga dari perangkat lain yang sedang login.</span>
            </label>

            <button
              type="submit"
              disabled={pwLoading}
              className="min-h-[44px] px-6 rounded-xl bg-[#1A1916] hover:bg-[#33302B] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:hover:bg-[#E6DFD3] dark:text-[#141311] text-sm font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {pwLoading ? 'Memperbarui...' : 'Perbarui kata sandi'}
            </button>
          </form>
        ) : (
          <div className="rounded-xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF] dark:bg-[#141311] p-4 text-sm text-[#57534E] dark:text-[#C4BDB3] leading-relaxed">
            Akun ini masuk memakai Google sehingga tidak menyimpan kata sandi lokal. Keamanan login dikelola langsung dari akun Google kamu.
          </div>
        )}
      </section>

      {/* 2. Autentikasi dua faktor (2FA) */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              Autentikasi dua faktor (2FA)
            </h2>
            <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
              Tambahan kode 6 digit dari aplikasi Authenticator saat masuk, supaya akun tetap aman walau kata sandi bocor.
            </p>
          </div>

          <span
            className={`text-xs font-semibold px-3 py-1 rounded-full border shrink-0 ${
              isTwoFaEnabled
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                : 'bg-[#EFE8DD] dark:bg-[#26231F] border-[#DFD6C7] dark:border-[#3A352E] text-[#57534E] dark:text-[#C4BDB3]'
            }`}
          >
            {isTwoFaEnabled ? 'Aktif' : 'Belum aktif'}
          </span>
        </div>

        {twoFaFeedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm border leading-relaxed ${
              twoFaFeedback.type === 'error'
                ? 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {twoFaFeedback.text}
          </div>
        )}

        {/* Tahap setup QR */}
        {twoFaStage === 'setup' && qrDataUrl && (
          <div className="rounded-2xl border border-[#DFD6C7] dark:border-[#3A352E] bg-[#F7F4EF] dark:bg-[#141311] p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 items-center">
              <div className="mx-auto sm:mx-0 rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E5DEC9] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt="Kode QR untuk aplikasi Authenticator"
                  className="w-[180px] h-[180px] block"
                />
              </div>

              <div className="space-y-3 min-w-0">
                <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                  1. Pindai kode QR di aplikasi Authenticator
                </p>
                <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
                  Pakai Google Authenticator, Authy, atau aplikasi serupa. Kalau tidak bisa scan dari HP yang sama, salin kode manual di bawah.
                </p>

                {manualSecret && (
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-mono text-xs sm:text-sm px-3 py-2 rounded-lg bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#E6DDD2] dark:border-[#2E2B26] text-[#141311] dark:text-[#F5F1EA] break-all">
                      {manualSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(manualSecret, 'secret')}
                      className="min-h-[38px] px-3 rounded-lg border border-[#DFD6C7] dark:border-[#3A352E] bg-[#FFFDF9] dark:bg-[#1C1A17] text-xs font-semibold hover:border-[#AD5D4E] transition cursor-pointer"
                    >
                      {copiedLabel === 'secret' ? 'Tersalin' : 'Salin kode'}
                    </button>
                  </div>
                )}

                {totpUri && (
                  <p className="text-xs text-[#6B665E] dark:text-[#A8A29E]">
                    Atau{' '}
                    <a
                      href={totpUri}
                      className="font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline"
                    >
                      buka langsung di aplikasi Authenticator
                    </a>
                    .
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleVerifyEnable2FA} className="space-y-3 pt-4 border-t border-[#E6DDD2] dark:border-[#2E2B26]">
              <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                2. Masukkan 6 digit angka untuk mengaktifkan
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full sm:w-48 h-11 px-4 rounded-xl bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#DFD6C7] dark:border-[#322F29] font-mono text-lg tracking-[0.3em] text-center focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20"
                />
                <button
                  type="submit"
                  disabled={twoFaLoading || verifyCode.length !== 6}
                  className="min-h-[44px] px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {twoFaLoading ? 'Memeriksa...' : 'Aktifkan 2FA'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaStage('idle');
                    setQrDataUrl('');
                    setManualSecret('');
                    setTotpUri('');
                    setVerifyCode('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-sm font-medium hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Daftar kode cadangan bila tersedia */}
        {backupCodes.length > 0 && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/8 p-4 sm:p-5 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                Kode cadangan (simpan di tempat aman)
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#C4BDB3]">
                Dipakai kalau HP kamu hilang atau aplikasi Authenticator tidak bisa dibuka. Tiap kode hanya berlaku satu kali.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {backupCodes.map((c) => (
                <code
                  key={c}
                  className="font-mono text-xs sm:text-sm text-center py-2 px-2 rounded-lg bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#E6DDD2] dark:border-[#2E2B26] text-[#141311] dark:text-[#F5F1EA]"
                >
                  {c}
                </code>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopy(backupCodes.join('\n'), 'backup')}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#1A1916] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:text-[#141311] text-xs font-semibold cursor-pointer"
              >
                {copiedLabel === 'backup' ? 'Semua kode tersalin' : 'Salin semua'}
              </button>
              <button
                type="button"
                onClick={handleDownloadBackupCodes}
                className="min-h-[38px] px-3.5 rounded-lg border border-[#DFD6C7] dark:border-[#3A352E] bg-[#FFFDF9] dark:bg-[#1C1A17] text-xs font-semibold hover:border-[#AD5D4E] cursor-pointer"
              >
                Unduh .txt
              </button>
            </div>
          </div>
        )}

        {/* Kontrol aktif / nonaktif */}
        {!hasPasswordAccount ? (
          <div className="rounded-xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF] dark:bg-[#141311] p-4 text-sm text-[#57534E] dark:text-[#C4BDB3] leading-relaxed">
            Saat ini 2FA hanya tersedia untuk akun dengan kata sandi. Kamu tetap aman dengan perlindungan dua langkah dari akun Google kamu.
          </div>
        ) : twoFaStage === 'idle' ? (
          !isTwoFaEnabled ? (
            <form onSubmit={handleStartEnable2FA} className="space-y-3 max-w-md">
              <div className="space-y-1.5">
                <label
                  htmlFor="kuma-2fa-enable-pw"
                  className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
                >
                  Konfirmasi kata sandi untuk menyiapkan 2FA
                </label>
                <input
                  id="kuma-2fa-enable-pw"
                  type="password"
                  required
                  value={twoFaPassword}
                  onChange={(e) => setTwoFaPassword(e.target.value)}
                  placeholder="Kata sandi akunmu"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20"
                />
              </div>
              <button
                type="submit"
                disabled={twoFaLoading}
                className="min-h-[44px] px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
              >
                {twoFaLoading ? 'Menyiapkan QR...' : 'Mulai aktifkan 2FA'}
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setTwoFaPassword('');
                  setTwoFaFeedback(null);
                  setTwoFaStage('regen');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-sm font-semibold hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition cursor-pointer"
              >
                Buat ulang kode cadangan
              </button>
              <button
                type="button"
                onClick={() => {
                  setTwoFaPassword('');
                  setTwoFaFeedback(null);
                  setTwoFaStage('disable');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#AD5D4E]/40 text-[#AD5D4E] dark:text-[#F09A8A] text-sm font-semibold hover:bg-[#AD5D4E]/10 transition cursor-pointer"
              >
                Nonaktifkan 2FA
              </button>
            </div>
          )
        ) : twoFaStage === 'disable' || twoFaStage === 'regen' ? (
          <form
            onSubmit={twoFaStage === 'disable' ? handleDisable2FA : handleRegenBackupCodes}
            className="space-y-3 max-w-md rounded-xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF] dark:bg-[#141311] p-4"
          >
            <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
              {twoFaStage === 'disable'
                ? 'Masukkan kata sandi untuk menonaktifkan 2FA'
                : 'Masukkan kata sandi untuk membuat kode cadangan baru'}
            </p>
            <input
              type="password"
              required
              autoFocus
              value={twoFaPassword}
              onChange={(e) => setTwoFaPassword(e.target.value)}
              placeholder="Kata sandi akunmu"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={twoFaLoading}
                className="min-h-[42px] px-4 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
              >
                {twoFaLoading
                  ? 'Memproses...'
                  : twoFaStage === 'disable'
                  ? 'Ya, nonaktifkan'
                  : 'Buat kode baru'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTwoFaStage('idle');
                  setTwoFaPassword('');
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-sm font-medium hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {/* 3. Passkey (Segera hadir) */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
            Passkey (sidik jari / wajah)
          </h2>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            Masuk lebih cepat tanpa mengetik kata sandi. Fitur ini sedang kami siapkan.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1 rounded-full border bg-[#EFE8DD] dark:bg-[#26231F] border-[#DFD6C7] dark:border-[#3A352E] text-[#57534E] dark:text-[#C4BDB3] whitespace-nowrap">
          Segera hadir
        </span>
      </section>

      {/* 4. Perangkat lain */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              Sesi perangkat lain
            </h2>
            <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
              Kalau sempat login di laptop pinjaman atau perangkat lain, kamu bisa mengeluarkan semuanya sekaligus.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRevokeOtherSessions}
            disabled={sessionLoading}
            className="min-h-[44px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-sm font-semibold hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition cursor-pointer disabled:opacity-60 shrink-0"
          >
            {sessionLoading ? 'Memproses...' : 'Keluar dari perangkat lain'}
          </button>
        </div>

        {sessionFeedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm border ${
              sessionFeedback.type === 'error'
                ? 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {sessionFeedback.text}
          </div>
        )}
      </section>
    </div>
  );
}