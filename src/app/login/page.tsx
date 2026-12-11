'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { KumaLogo } from '@/components/KumaLogo';
import { authClient, signIn, signUp } from '@/lib/auth-client';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

type AuthMode = 'login' | 'register' | 'forgot' | 'verify-sent';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await signIn.social({
        provider: 'google',
        callbackURL: '/dashboard',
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
    setLoading(true);
    setMessage(null);
    try {
      await authClient.sendVerificationEmail({
        email: email.trim().toLowerCase(),
        callbackURL: '/create',
      });
      setMessage({
        type: 'success',
        text: 'Tautan verifikasi baru telah dikirim. Cek kotak masuk atau folder Spam.',
      });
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

    try {
      if (mode === 'login') {
        const res = await signIn.email({
          email: email.trim().toLowerCase(),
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

          setMessage({
            type: 'error',
            text: 'Email atau kata sandi tidak sesuai.',
          });
          setLoading(false);
          return;
        }

        if ((res.data as { twoFactorRedirect?: boolean })?.twoFactorRedirect) {
          router.push('/login/2fa');
          return;
        }

        router.push('/dashboard');
        router.refresh();
      } else if (mode === 'register') {
        if (password.length < 8) {
          setMessage({
            type: 'error',
            text: 'Kata sandi minimal 8 karakter.',
          });
          setLoading(false);
          return;
        }

        const res = await signUp.email({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          callbackURL: '/create',
        });

        if (res.error) {
          setMessage({
            type: 'error',
            text: res.error.message || 'Pendaftaran gagal. Pastikan email valid atau belum digunakan.',
          });
          setLoading(false);
          return;
        }

        setMode('verify-sent');
        setMessage({
          type: 'success',
          text: `Tautan verifikasi telah dikirim ke ${email.trim().toLowerCase()}.`,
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
            email: email.trim().toLowerCase(),
            redirectTo: '/reset-password',
          });
        }

        setMessage({
          type: 'success',
          text: 'Jika email terdaftar, tautan atur ulang kata sandi telah dikirim ke kotak masukmu.',
        });
        setLoading(false);
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Terjadi gangguan koneksi. Silakan coba beberapa saat lagi.',
      });
      setLoading(false);
    }
  };

  return (
    <div
      className={`${jakarta.className} min-h-svh bg-[#F5F1EA] text-[#24231e] flex flex-col justify-between p-5 sm:p-8`}
    >
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <Link href="/">
          <KumaLogo className="h-7 sm:h-8 w-auto" />
        </Link>
        <Link
          href="/"
          className="text-xs sm:text-sm font-medium text-[#6B665E] hover:text-[#24231e] transition"
        >
          ← Kembali
        </Link>
      </header>

      <main className="w-full max-w-md mx-auto my-auto py-8">
        <div className="rounded-4xl bg-[#FAF7F2] border border-[#E5DEC9] p-7 sm:p-10 shadow-[0_24px_60px_-20px_rgba(36,35,30,0.12)] space-y-6">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#24231e]">
              {mode === 'login' && 'Selamat datang kembali'}
              {mode === 'register' && 'Buat akun kuma.'}
              {mode === 'forgot' && 'Atur ulang kata sandi'}
              {mode === 'verify-sent' && 'Cek kotak masuk emailmu'}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B665E]">
              {mode === 'login' && 'Kelola ruang kamera acaramu & buka Kuma Vault.'}
              {mode === 'register' && 'Mulai buat ruang foto analog untuk acaramu.'}
              {mode === 'forgot' && 'Masukkan email akunmu untuk menerima tautan pemulihan.'}
              {mode === 'verify-sent' &&
                'Klik tautan verifikasi di email untuk langsung masuk ke halaman pembuatan acara.'}
            </p>
          </div>

          {message && (
            <div
              className={`p-3.5 rounded-2xl text-xs sm:text-sm font-medium ${
                message.type === 'error'
                  ? 'bg-red-50 text-[#A03E2D] border border-[#A03E2D]/20'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {message.text}
            </div>
          )}

          {mode === 'verify-sent' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-xs text-[#6B665E] leading-relaxed">
                Setelah tautan verifikasi diklik, kamu akan otomatis masuk ke halaman{' '}
                <strong className="text-[#24231e]">Buat Acara Baru</strong>.
              </div>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Mengirim ulang...' : 'Kirim Ulang Email Verifikasi'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setMessage(null);
                }}
                className="w-full text-center text-xs font-semibold text-[#6B665E] hover:text-[#24231e] cursor-pointer"
              >
                ← Kembali ke halaman Masuk
              </button>
            </div>
          ) : (
            <>
              {mode !== 'forgot' && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="w-full py-3.5 px-5 rounded-full bg-white hover:bg-[#F5F1EA] border border-[#DFD9CE] text-xs sm:text-sm font-semibold text-[#24231e] flex items-center justify-center gap-3 shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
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
                    <div className="border-t border-[#E5DEC9] w-full" />
                    <span className="bg-[#FAF7F2] px-3 text-[11px] font-medium text-[#8C857B]">
                      atau dengan email
                    </span>
                    <div className="border-t border-[#E5DEC9] w-full" />
                  </div>
                </>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#24231e] mb-1.5">
                      Nama Lengkap / Pasangan
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Raka & Nadya"
                      className="w-full px-4 py-3 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-sm focus:outline-none focus:border-[#A03E2D]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#24231e] mb-1.5">
                    Alamat Email
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-4 py-3 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-sm focus:outline-none focus:border-[#A03E2D]"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-[#24231e]">
                        Kata Sandi
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setMessage(null);
                          }}
                          className="text-xs font-semibold text-[#A03E2D] hover:underline cursor-pointer"
                        >
                          Lupa sandi?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full px-4 py-3 rounded-2xl bg-[#F5F1EA] border border-[#DFD9CE] text-sm focus:outline-none focus:border-[#A03E2D]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#FAF7F2] text-xs sm:text-sm font-semibold transition shadow-md cursor-pointer disabled:opacity-50"
                >
                  {loading
                    ? 'Memproses...'
                    : mode === 'login'
                    ? 'Masuk ke Akun →'
                    : mode === 'register'
                    ? 'Buat Akun Sekarang →'
                    : 'Kirim Tautan Reset Sandi →'}
                </button>
              </form>

              <div className="pt-2 text-center text-xs text-[#6B665E]">
                {mode === 'login' ? (
                  <>
                    Belum punya akun?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setMessage(null);
                      }}
                      className="font-bold text-[#A03E2D] hover:underline cursor-pointer"
                    >
                      Daftar gratis
                    </button>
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
                      className="font-bold text-[#A03E2D] hover:underline cursor-pointer"
                    >
                      Masuk di sini
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      <footer className="text-center text-[11px] text-[#8C857B] pb-2">
        Dilindungi enkripsi sesi &amp; autentikasi dua langkah (2FA)
      </footer>
    </div>
  );
}