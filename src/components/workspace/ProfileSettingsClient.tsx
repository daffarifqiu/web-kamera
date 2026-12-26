'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

interface ProfileSettingsClientProps {
  initialName: string;
  email: string;
  emailVerified: boolean;
  hasPasswordAccount: boolean;
  hasGoogleLinked: boolean;
}

export function ProfileSettingsClient({
  initialName,
  email,
  emailVerified,
  hasPasswordAccount,
  hasGoogleLinked,
}: ProfileSettingsClientProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isDirty = name.trim() !== initialName.trim();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleaned = name.trim();
    if (cleaned.length < 2) {
      setFeedback({ type: 'error', text: 'Nama minimal 2 huruf ya.' });
      return;
    }

    setSaving(true);
    try {
      const res = await authClient.updateUser({ name: cleaned });
      if (res?.error) {
        setFeedback({
          type: 'error',
          text:
            res.error.status === 429
              ? 'Terlalu banyak percobaan. Tunggu sebentar lalu simpan lagi.'
              : res.error.message || 'Gagal menyimpan perubahan nama.',
        });
      } else {
        setFeedback({ type: 'success', text: 'Nama profil berhasil diperbarui.' });
        router.refresh();
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'Koneksi sedang bermasalah. Coba ulangi beberapa saat lagi.',
      });
    } finally {
      setSaving(false);
    }
  };

  const displayInitial = (name.trim() || email.split('@')[0] || 'H').charAt(0).toUpperCase();

  return (
    <div className="space-y-6">
      {/* Kartu identitas utama */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#AD5D4E] text-white font-serif text-2xl font-bold flex items-center justify-center shrink-0">
            {displayInitial}
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA] truncate">
              {initialName || email.split('@')[0]}
            </h2>
            <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] truncate">{email}</p>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm border leading-relaxed ${
              feedback.type === 'error'
                ? 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSaveName} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="kuma-profile-name"
              className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]"
            >
              Nama tampilan
            </label>
            <input
              id="kuma-profile-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Raka & Nadya"
              className="w-full max-w-md h-11 px-3.5 rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
            />
            <p className="text-xs text-[#6B665E] dark:text-[#A8A29E]">
              Nama ini muncul di header akun dan sebagai nama pemilik acara.
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#141311] dark:text-[#F5F1EA]">
              Email akun
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="h-11 px-3.5 rounded-xl bg-[#EFE8DD]/70 dark:bg-[#221F1B] border border-[#E6DDD2] dark:border-[#2E2B26] text-sm text-[#57534E] dark:text-[#C4BDB3] inline-flex items-center">
                {email}
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                  emailVerified
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                }`}
              >
                {emailVerified ? 'Terverifikasi' : 'Belum terverifikasi'}
              </span>
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={saving || !isDirty}
              className="min-h-[44px] px-6 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan perubahan'}
            </button>
          </div>
        </form>
      </section>

      {/* Kartu metode masuk */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
            Cara masuk ke akun
          </h2>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E]">
            Metode yang bisa kamu pakai untuk masuk ke ruang acara.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF] dark:bg-[#141311] px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                Email &amp; kata sandi
              </p>
              <p className="text-xs text-[#6B665E] dark:text-[#A8A29E]">
                {hasPasswordAccount
                  ? 'Aktif untuk akun ini.'
                  : 'Akun ini dibuat lewat Google sehingga belum memakai kata sandi.'}
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                hasPasswordAccount
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-[#EFE8DD] dark:bg-[#26231F] border-[#DFD6C7] dark:border-[#3A352E] text-[#57534E] dark:text-[#C4BDB3]'
              }`}
            >
              {hasPasswordAccount ? 'Terhubung' : 'Tidak aktif'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#F7F4EF] dark:bg-[#141311] px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                Akun Google
              </p>
              <p className="text-xs text-[#6B665E] dark:text-[#A8A29E]">
                {hasGoogleLinked
                  ? 'Terhubung — bisa langsung klik Lanjutkan dengan Google saat masuk.'
                  : 'Belum terhubung dengan akun Google.'}
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                hasGoogleLinked
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-[#EFE8DD] dark:bg-[#26231F] border-[#DFD6C7] dark:border-[#3A352E] text-[#57534E] dark:text-[#C4BDB3]'
              }`}
            >
              {hasGoogleLinked ? 'Terhubung' : 'Belum'}
            </span>
          </div>
        </div>

        <div className="pt-1">
          <Link
            href="/settings/security"
            className="text-sm font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline"
          >
            Atur kata sandi &amp; autentikasi dua langkah (2FA) →
          </Link>
        </div>
      </section>
    </div>
  );
}