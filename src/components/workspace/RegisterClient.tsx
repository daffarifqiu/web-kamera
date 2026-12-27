'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthSplitLayout } from '@/components/workspace/AuthSplitLayout';
import { BRAND_CONFIG } from '@/lib/kuma-pricing';
import { authClient, signUp } from '@/lib/auth-client';

const DISCOVERY_OPTIONS = [
  { value: '', label: 'Pilih salah satu' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'teman_keluarga', label: 'Teman atau keluarga' },
  { value: 'wo_vendor', label: 'Wedding Organizer / Vendor' },
  { value: 'google', label: 'Google / Pencarian' },
  { value: 'lainnya', label: 'Lainnya' },
];

interface RegisterClientProps {
  nextPath: string;
  initialReferralCode?: string;
}

function readReferralCookie(): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|;\s*)kuma_ref=([^;]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]).trim().toUpperCase() : '';
}

function writeReferralCookie(code: string) {
  if (typeof document === 'undefined') return;
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  document.cookie = `kuma_ref=${encodeURIComponent(clean)}; path=/; max-age=2592000; samesite=lax`;
}

export function RegisterClient({
  nextPath,
  initialReferralCode = '',
}: RegisterClientProps) {
  const router = useRouter();

  const [step, setStep] = useState<'form' | 'verify-sent'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [discoverySource, setDiscoverySource] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode.toUpperCase());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    const cleanInitial = initialReferralCode.trim().toUpperCase();
    if (cleanInitial) {
      setReferralCode(cleanInitial);
      writeReferralCookie(cleanInitial);
      return;
    }
    const fromCookie = readReferralCookie();
    if (fromCookie) {
      setReferralCode(fromCookie);
    }
  }, [initialReferralCode]);

  const handleResendVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setMessage({ type: 'error', text: 'Isi alamat emailmu dulu ya.' });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      const res = await authClient.sendVerificationEmail({
        email: cleanEmail,
        callbackURL: nextPath,
      });
      if (res?.error) {
        setMessage({
          type: 'error',
          text: res.error.message || 'Gagal mengirim ulang email verifikasi.',
        });
      } else {
        setMessage({
          type: 'success',
          text: 'Tautan verifikasi baru sudah dikirim. Cek kotak masuk atau folder Spam.',
        });
      }
    } catch {
      setMessage({ type: 'error', text: 'Gagal mengirim ulang email verifikasi.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanWa = whatsapp.trim();
    const cleanRef = referralCode.trim().toUpperCase();

    if (cleanName.length < 2) {
      setMessage({ type: 'error', text: 'Nama minimal 2 huruf.' });
      return;
    }
    if (!cleanWa) {
      setMessage({ type: 'error', text: 'Nomor Whatsapp wajib diisi.' });
      return;
    }
    if (password.length < 8) {
      setMessage({ type: 'error', text: 'Kata sandi minimal 8 karakter.' });
      return;
    }
    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Konfirmasi kata sandi tidak sama.' });
      return;
    }

    if (cleanRef) {
      writeReferralCookie(cleanRef);
    }

    setLoading(true);
    try {
      const payload = {
        name: cleanName,
        email: cleanEmail,
        password,
        callbackURL: nextPath,
        whatsapp: cleanWa,
        discoverySource: discoverySource || undefined,
        referralCode: cleanRef || undefined,
      } as Parameters<typeof signUp.email>[0];

      const res = await signUp.email(payload);

      if (res.error) {
        setMessage({
          type: 'error',
          text:
            res.error.status === 429
              ? 'Terlalu banyak percobaan. Tunggu sebentar lalu ulangi.'
              : res.error.message || 'Pendaftaran gagal. Cek kembali data kamu.',
        });
        setLoading(false);
        return;
      }

      setStep('verify-sent');
      setMessage({
        type: 'success',
        text: `Tautan verifikasi sudah dikirim ke ${cleanEmail}.`,
      });
      setLoading(false);
    } catch {
      setMessage({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi beberapa saat lagi.',
      });
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      collageHeadline="Satu acara, banyak sudut pandang."
      exposureCounter="14 / 24 EXP"
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#78716C] dark:text-[#9E978D]">
            {step === 'verify-sent' ? 'Verifikasi email' : 'Buat akun'}
          </p>
          <h1 className="font-serif text-3xl sm:text-[34px] font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
            {step === 'verify-sent' ? 'Cek kotak masuk emailmu' : 'Mulai acara pertamamu.'}
          </h1>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            {step === 'verify-sent'
              ? 'Klik tautan verifikasi di email supaya kamu bisa langsung membuka ruang acaramu.'
              : `Isi data di bawah untuk membuat akun ${BRAND_CONFIG.name}.`}
          </p>
        </div>

        {message && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm border leading-relaxed ${
              message.type === 'error'
                ? 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {message.text}
          </div>
        )}

        {step === 'verify-sent' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={loading}
              className="w-full min-h-[44px] px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Mengirim ulang...' : 'Kirim ulang email verifikasi'}
            </button>
            <button
              type="button"
              onClick={() => router.push(`/login?next=${encodeURIComponent(nextPath)}`)}
              className="w-full text-center text-sm font-medium text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA] cursor-pointer"
            >
              ← Lanjut ke halaman Masuk
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-name" className="block text-sm font-medium">
                  Nama
                </label>
                <input
                  id="kuma-reg-name"
                  type="text"
                  required
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-email" className="block text-sm font-medium">
                  Alamat Email
                </label>
                <input
                  id="kuma-reg-email"
                  type="email"
                  required
                  maxLength={120}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-wa" className="block text-sm font-medium">
                  Nomor Whatsapp
                </label>
                <input
                  id="kuma-reg-wa"
                  type="tel"
                  required
                  maxLength={24}
                  autoComplete="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812 3456 7890"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-password" className="block text-sm font-medium">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="kuma-reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-xs text-[#78716C] cursor-pointer"
                  >
                    {showPassword ? 'Tutup' : 'Lihat'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-confirm" className="block text-sm font-medium">
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="kuma-reg-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Lihat konfirmasi kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-xs text-[#78716C] cursor-pointer"
                  >
                    {showConfirmPassword ? 'Tutup' : 'Lihat'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-source" className="block text-sm font-medium">
                  Darimana Anda menemukan Kuma?
                </label>
                <select
                  id="kuma-reg-source"
                  value={discoverySource}
                  onChange={(e) => setDiscoverySource(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                >
                  {DISCOVERY_OPTIONS.map((opt) => (
                    <option key={opt.value || 'empty'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="kuma-reg-ref" className="block text-sm font-medium">
                  Kode Referral <span className="text-xs font-normal text-[#78716C]">(Opsional)</span>
                </label>
                <input
                  id="kuma-reg-ref"
                  type="text"
                  maxLength={32}
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="KUMA-XXXX"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm uppercase tracking-wider focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                />
                <p className="text-xs text-[#78716C] dark:text-[#9E978D]">
                  Dari teman yang mengajakmu. Hanya bisa diisi sekarang.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Membuat akun...' : 'Buat akun'}
              </button>
            </form>

            <p className="text-sm text-[#6B665E] dark:text-[#A8A29E]">
              Sudah punya akun?{' '}
              <Link
                href={`/login?next=${encodeURIComponent(nextPath)}`}
                className="font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline"
              >
                Masuk
              </Link>
            </p>
          </>
        )}
      </div>
    </AuthSplitLayout>
  );
}
