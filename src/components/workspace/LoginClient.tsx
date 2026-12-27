'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthSplitLayout } from '@/components/workspace/AuthSplitLayout';
import { BRAND_CONFIG } from '@/lib/kuma-pricing';
import { authClient, signIn, signUp } from '@/lib/auth-client';

type AuthMode = 'login' | 'register' | 'forgot' | 'verify-sent';

interface LoginClientProps {
  hasGoogleOAuth: boolean;
  nextPath: string;
  initialVerifyPending?: boolean;
  prefillEmail?: string;
}

export function LoginClient({
  hasGoogleOAuth,
  nextPath,
  initialVerifyPending = false,
  prefillEmail = '',
}: LoginClientProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialVerifyPending ? 'verify-sent' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    initialVerifyPending
      ? {
          type: 'error',
          text: 'Email kamu belum diverifikasi. Klik tautan di kotak masuk atau kirim ulang tautan verifikasi di bawah.',
        }
      : null
  );

  const handleGoogleLogin = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await signIn.social({
        provider: 'google',
        callbackURL: nextPath,
      });
      if (res?.error) {
        setMessage({
          type: 'error',
          text: res.error.message || 'Gagal terhubung dengan Google.',
        });
        setLoading(false);
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Gagal terhubung ke server autentikasi.',
      });
      setLoading(false);
    }
  };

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
        callbackURL: '/dashboard',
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
      setMessage({
        type: 'error',
        text: 'Gagal mengirim ulang email verifikasi.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const cleanEmail = email.trim().toLowerCase();

    try {
      if (mode === 'login') {
        const res = await signIn.email({
          email: cleanEmail,
          password,
        });

        if (res.error) {
          if (res.error.status === 403) {
            setMode('verify-sent');
            setMessage({
              type: 'error',
              text: 'Email kamu belum diverifikasi. Silakan klik tautan yang dikirim ke emailmu.',
            });
            setLoading(false);
            return;
          }

          if (res.error.status === 429) {
            setMessage({
              type: 'error',
              text: 'Terlalu banyak percobaan dalam waktu singkat. Tunggu sekitar 1 menit lalu coba lagi.',
            });
            setLoading(false);
            return;
          }

          setMessage({
            type: 'error',
            text: 'Email atau kata sandi tidak cocok.',
          });
          setLoading(false);
          return;
        }

        if ((res.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
          router.push(`/login/2fa?next=${encodeURIComponent(nextPath)}`);
          return;
        }

        router.push(nextPath);
        router.refresh();
      } else if (mode === 'register') {
        if (name.trim().length < 2) {
          setMessage({ type: 'error', text: 'Nama minimal 2 huruf.' });
          setLoading(false);
          return;
        }
        if (password.length < 8) {
          setMessage({ type: 'error', text: 'Kata sandi minimal 8 karakter.' });
          setLoading(false);
          return;
        }

        const res = await signUp.email({
          name: name.trim(),
          email: cleanEmail,
          password,
          callbackURL: '/dashboard',
        });

        if (res.error) {
          setMessage({
            type: 'error',
            text:
              res.error.status === 429
                ? 'Terlalu banyak percobaan. Tunggu sebentar lalu ulangi.'
                : res.error.message || 'Pendaftaran gagal. Cek email atau coba email lain.',
          });
          setLoading(false);
          return;
        }

        setMode('verify-sent');
        setMessage({
          type: 'success',
          text: `Tautan verifikasi sudah dikirim ke ${cleanEmail}.`,
        });
        setLoading(false);
      } else if (mode === 'forgot') {
        const clientAny = authClient as unknown as {
          forgetPassword?: (opts: { email: string; redirectTo: string }) => Promise<unknown>;
          requestPasswordReset?: (opts: { email: string; redirectTo: string }) => Promise<unknown>;
        };

        const fn = clientAny.requestPasswordReset || clientAny.forgetPassword;
        if (fn) {
          await fn({
            email: cleanEmail,
            redirectTo: '/reset-password',
          });
        }

        setMessage({
          type: 'success',
          text: 'Kalau email itu terdaftar, tautan untuk bikin sandi baru sudah dikirim ke kotak masukmu.',
        });
        setLoading(false);
      }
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
          <h1 className="font-serif text-3xl sm:text-[34px] font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
            {mode === 'login' && `Masuk ke ${BRAND_CONFIG.name}`}
            {mode === 'register' && `Buat akun ${BRAND_CONFIG.name}`}
            {mode === 'forgot' && 'Lupa kata sandi'}
            {mode === 'verify-sent' && 'Cek kotak masuk emailmu'}
          </h1>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            {mode === 'login' && 'Kelola QR, kamera tamu, dan semua foto acaramu di satu tempat.'}
            {mode === 'register' && 'Daftar gratis, lalu siapkan kamera untuk acaramu.'}
            {mode === 'forgot' && 'Tulis emailmu, nanti kami kirim tautan untuk bikin sandi baru.'}
            {mode === 'verify-sent' &&
              'Klik tautan verifikasi di email supaya kamu bisa langsung membuka ruang acaramu.'}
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

        {mode === 'verify-sent' ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="kuma-verify-email"
                className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
              >
                Alamat email
              </label>
              <input
                id="kuma-verify-email"
                type="email"
                required
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
              />
            </div>

            <button
              type="button"
              onClick={handleResendVerification}
              disabled={loading}
              className="w-full min-h-[44px] px-5 rounded-xl bg-[#1A1916] hover:bg-[#33302B] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:hover:bg-[#E6DFD3] dark:text-[#141311] text-sm font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Mengirim ulang...' : 'Kirim ulang email verifikasi'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setMessage(null);
              }}
              className="w-full text-center text-sm font-medium text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA] cursor-pointer"
            >
              ← Kembali ke halaman Masuk
            </button>
          </div>
        ) : (
          <>
            {hasGoogleOAuth && mode !== 'forgot' && (
              <>
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#FFFDF9] dark:bg-[#1C1A17] hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] border border-[#DFD6C7] dark:border-[#322F29] text-sm font-semibold text-[#141311] dark:text-[#F5F1EA] flex items-center justify-center gap-3 transition cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.05 21.2 7.24 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.03 14.04c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.18H1.02C.37 7.47 0 8.93 0 10.48s.37 3.01 1.02 4.3l4.01-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.79 0 3.41.62 4.68 1.82l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"
                    />
                  </svg>
                  <span>Lanjutkan dengan Google</span>
                </button>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-[#E6DDD2] dark:border-[#2E2B26] w-full" />
                  <span className="bg-[#F7F4EF] dark:bg-[#141311] px-3 text-xs text-[#78716C] dark:text-[#9E978D] whitespace-nowrap">
                    atau pakai email
                  </span>
                  <div className="border-t border-[#E6DDD2] dark:border-[#2E2B26] w-full" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="kuma-auth-name"
                    className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
                  >
                    Nama lengkap atau pasangan
                  </label>
                  <input
                    id="kuma-auth-name"
                    type="text"
                    required
                    maxLength={80}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Raka & Nadya"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="kuma-auth-email"
                  className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
                >
                  Email
                </label>
                <input
                  id="kuma-auth-email"
                  type="email"
                  required
                  maxLength={120}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                />
              </div>

              {mode !== 'forgot' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="kuma-auth-password"
                      className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
                    >
                      Kata sandi
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setMessage(null);
                        }}
                        className="text-xs font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline cursor-pointer"
                      >
                        Lupa sandi?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="kuma-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#FFFDF9] dark:bg-[#191714] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#78716C] hover:text-[#141311] dark:hover:text-[#F5F1EA] cursor-pointer"
                    >
                      {showPassword ? (
                        <svg
                          className="w-4 h-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg
                          className="w-4 h-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? 'Memproses...'
                  : mode === 'login'
                  ? 'Masuk'
                  : mode === 'register'
                  ? 'Daftar sekarang'
                  : 'Kirim tautan reset sandi'}
              </button>
            </form>

            <div className="text-sm text-[#6B665E] dark:text-[#A8A29E] pt-1">
              {mode === 'login' ? (
                <>
                  Belum punya akun?{' '}
                  <Link
                    href={
                      nextPath && nextPath !== '/dashboard'
                        ? `/register?next=${encodeURIComponent(nextPath)}`
                        : '/register'
                    }
                    className="font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline"
                  >
                    Daftar gratis
                  </Link>
                </>
              ) : (
                <>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setMessage(null);
                    }}
                    className="font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline cursor-pointer"
                  >
                    Masuk di sini
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </AuthSplitLayout>
  );
}