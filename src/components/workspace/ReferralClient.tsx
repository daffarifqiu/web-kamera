'use client';

import React, { useState } from 'react';
import { BRAND_CONFIG, formatRupiah } from '@/lib/kuma-pricing';

export interface ReferralHistoryItem {
  id: string;
  maskedEmail: string;
  status: 'pending' | 'credited' | 'cancelled';
  rewardAmount: number;
  createdAt: string;
}

interface ReferralClientProps {
  referralCode: string;
  defaultBaseUrl: string;
  history: ReferralHistoryItem[];
  loadError?: string | null;
}

const ID_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function formatDateId(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '—';
  const wib = new Date(ms + 7 * 60 * 60 * 1000);
  return `${wib.getUTCDate()} ${ID_MONTHS[wib.getUTCMonth()] ?? ''} ${wib.getUTCFullYear()}`;
}

const STATUS_STYLES: Record<
  ReferralHistoryItem['status'],
  { label: string; cls: string }
> = {
  credited: {
    label: 'Tercatat',
    cls: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300',
  },
  pending: {
    label: 'Menunggu',
    cls: 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300',
  },
  cancelled: {
    label: 'Batal',
    cls: 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]',
  },
};

export function ReferralClient({
  referralCode,
  defaultBaseUrl,
  history,
  loadError = null,
}: ReferralClientProps) {
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null);

  const shareBase = defaultBaseUrl.replace(/\/+$/, '');
  const shareUrl = `${shareBase}/login?ref=${encodeURIComponent(referralCode)}`;
  const waText = `Halo! Coba pakai ${BRAND_CONFIG.name} buat kamera disposable digital di acaramu—tamu tinggal scan QR tanpa install aplikasi. Daftar lewat tautanku (kode: ${referralCode}): ${shareUrl}`;

  const creditedTotal = history
    .filter((item) => item.status === 'credited')
    .reduce((sum, item) => sum + item.rewardAmount, 0);
  const pendingCount = history.filter((item) => item.status === 'pending').length;

  const handleCopy = async (value: string, target: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      // Abaikan jika clipboard ditolak browser
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
          Ajak Teman
        </h1>
        <p className="text-sm sm:text-base text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
          Bagikan kode pribadimu ke pasangan, sahabat, atau wedding organizer yang sedang menyiapkan acara.
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl px-4 py-3 text-sm border bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]"
        >
          {loadError}
        </div>
      )}

      {/* Kartu kode utama */}
      {referralCode && (
        <section className="rounded-3xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-6 sm:p-7 shadow-sm space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#AD5D4E] dark:text-[#E08A79]">
              Kode undanganmu
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <code className="font-mono text-2xl sm:text-3xl font-bold tracking-wider px-4 py-2 rounded-2xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] text-[#141311] dark:text-[#F5F1EA]">
                {referralCode}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(referralCode, 'code')}
                className="min-h-[44px] px-5 rounded-xl bg-[#1A1916] hover:bg-[#33302B] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:hover:bg-[#E6DFD3] dark:text-[#141311] text-sm font-semibold transition cursor-pointer"
              >
                {copiedTarget === 'code' ? 'Kode tersalin' : 'Salin kode'}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E6DDD2] dark:border-[#2E2B26]">
            <label
              htmlFor="kuma-referral-link"
              className="block text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]"
            >
              Tautan ajakan
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="kuma-referral-link"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#DFD6C7] dark:border-[#322F29] font-mono text-xs sm:text-sm text-[#141311] dark:text-[#F5F1EA]"
              />
              <button
                type="button"
                onClick={() => handleCopy(shareUrl, 'link')}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-sm font-semibold hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition cursor-pointer shrink-0"
              >
                {copiedTarget === 'link' ? 'Tautan tersalin' : 'Salin tautan'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shrink-0"
              >
                Kirim via WhatsApp
              </a>
            </div>
          </div>

          <p className="text-xs text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            Cara kerja: kirim kode atau tautan di atas ke temanmu. Saat mereka memakai kode undanganmu dan menyelesaikan transaksi pertamanya, statusnya akan tercatat otomatis di riwayat bawah ini.
          </p>
        </section>
      )}

      {/* Ringkasan */}
      <section
        aria-label="Ringkasan ajak teman"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
      >
        <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
            Teman diajak
          </p>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-[#141311] dark:text-[#F5F1EA]">
            {history.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
            Menunggu konfirmasi
          </p>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-amber-700 dark:text-amber-400">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
          <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
            Apresiasi tercatat
          </p>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400">
            {creditedTotal > 0 ? formatRupiah(creditedTotal) : 'Rp 0'}
          </p>
        </div>
      </section>

      {/* Riwayat */}
      <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 sm:p-6 shadow-sm space-y-4">
        <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
          Riwayat undangan
        </h2>

        {history.length === 0 ? (
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] py-4 leading-relaxed">
            Belum ada teman yang menggunakan kode undanganmu. Mulai bagikan lewat tombol WhatsApp di atas.
          </p>
        ) : (
          <div className="divide-y divide-[#E6DDD2] dark:divide-[#2E2B26]">
            {history.map((item) => {
              const st = STATUS_STYLES[item.status];
              return (
                <div
                  key={item.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-[#141311] dark:text-[#F5F1EA]">
                      {item.maskedEmail}
                    </p>
                    <p className="text-xs text-[#6B665E] dark:text-[#A8A29E]">
                      {formatDateId(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-[#141311] dark:text-[#F5F1EA]">
                      {item.rewardAmount > 0 ? formatRupiah(item.rewardAmount) : '—'}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${st.cls}`}
                    >
                      {st.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}