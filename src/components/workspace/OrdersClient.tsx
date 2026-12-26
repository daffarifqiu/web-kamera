'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { formatRupiah } from '@/lib/kuma-pricing';

export interface HostOrderItem {
  orderId: string;
  eventId: string | null;
  eventSlug: string | null;
  eventTitle: string;
  packageLabel: string;
  hasUnlimitedAddon: boolean;
  amount: number;
  statusRaw: string;
  paymentMethod: string;
  createdAt: string | null;
}

interface OrdersClientProps {
  initialOrders: HostOrderItem[];
  loadError?: string | null;
}

type OrderFilter = 'all' | 'paid' | 'pending' | 'other';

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

function classifyStatus(raw: string): {
  group: Exclude<OrderFilter, 'all'>;
  label: string;
  badgeClass: string;
} {
  const s = raw.trim().toLowerCase();
  if (s === 'paid' || s === 'settlement' || s === 'capture') {
    return {
      group: 'paid',
      label: 'Lunas',
      badgeClass:
        'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300',
    };
  }
  if (s === 'pending') {
    return {
      group: 'pending',
      label: 'Menunggu bayar',
      badgeClass:
        'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300',
    };
  }
  if (s === 'expire' || s === 'expired') {
    return {
      group: 'other',
      label: 'Kedaluwarsa',
      badgeClass:
        'bg-[#EFE8DD] dark:bg-[#26231F] border-[#DFD6C7] dark:border-[#3A352E] text-[#57534E] dark:text-[#C4BDB3]',
    };
  }
  return {
    group: 'other',
    label: 'Gagal / Batal',
    badgeClass:
      'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]',
  };
}

function formatDateWib(iso: string | null): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '—';
  const wib = new Date(ms + 7 * 60 * 60 * 1000);
  const d = wib.getUTCDate();
  const m = ID_MONTHS[wib.getUTCMonth()] ?? '';
  const y = wib.getUTCFullYear();
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mm = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${d} ${m} ${y} · ${hh}:${mm} WIB`;
}

function formatMethod(method: string): string {
  const m = method.trim().toLowerCase();
  if (!m || m === 'qris') return 'QRIS';
  if (m === 'bank_transfer' || m === 'va') return 'Transfer Bank';
  if (m === 'gopay') return 'GoPay';
  return method.toUpperCase();
}

export function OrdersClient({
  initialOrders,
  loadError = null,
}: OrdersClientProps) {
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let paidCount = 0;
    let pendingCount = 0;
    let paidTotal = 0;

    for (const order of initialOrders) {
      const info = classifyStatus(order.statusRaw);
      if (info.group === 'paid') {
        paidCount += 1;
        paidTotal += order.amount;
      } else if (info.group === 'pending') {
        pendingCount += 1;
      }
    }

    return {
      totalCount: initialOrders.length,
      paidCount,
      pendingCount,
      paidTotal,
    };
  }, [initialOrders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialOrders.filter((order) => {
      const info = classifyStatus(order.statusRaw);
      if (filter !== 'all' && info.group !== filter) return false;
      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.eventTitle.toLowerCase().includes(q) ||
        order.packageLabel.toLowerCase().includes(q)
      );
    });
  }, [initialOrders, filter, query]);

  const handleCopyOrderId = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopiedId(orderId);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Abaikan jika clipboard ditolak browser
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
          Riwayat Order
        </h1>
        <p className="text-sm sm:text-base text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
          Pantau seluruh transaksi paket dan penambahan kuota untuk acara kamu.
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

      {initialOrders.length > 0 && (
        <section
          aria-label="Ringkasan transaksi"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
        >
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Total belanja lunas
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              {summary.paidTotal > 0 ? formatRupiah(summary.paidTotal) : 'Rp 0'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Transaksi lunas
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400">
              {summary.paidCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Menunggu pembayaran
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-amber-700 dark:text-amber-400">
              {summary.pendingCount}
            </p>
          </div>
        </section>
      )}

      {initialOrders.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'paid', label: 'Lunas' },
                { key: 'pending', label: 'Menunggu' },
                { key: 'other', label: 'Lainnya' },
              ] as { key: OrderFilter; label: string }[]
            ).map((opt) => {
              const active = filter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilter(opt.key)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#1A1916] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:text-[#141311]'
                      : 'border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] text-[#57534E] dark:text-[#B5AEA4] hover:border-[#AD5D4E]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari Order ID atau nama acara..."
            aria-label="Cari pesanan"
            className="w-full md:w-72 h-10 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] placeholder:text-[#8E887E] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
          />
        </div>
      )}

      {initialOrders.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#DFD6C7] dark:border-[#3A352E] bg-[#FFFDF9] dark:bg-[#1C1A17] px-6 py-14 text-center space-y-4">
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-serif text-2xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              Belum ada riwayat order
            </h2>
            <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
              Transaksi paket acara atau tambah kuota tamu akan muncul otomatis di sini.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="min-h-[44px] inline-flex items-center justify-center px-6 rounded-xl bg-[#1A1916] hover:bg-[#33302B] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:hover:bg-[#E6DFD3] dark:text-[#141311] text-sm font-semibold transition"
          >
            Kembali ke Acara
          </Link>
        </section>
      ) : filtered.length === 0 ? (
        <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] px-6 py-12 text-center space-y-2">
          <p className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
            Transaksi tidak ditemukan
          </p>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E]">
            Coba kata kunci lain atau pilih tab status Semua.
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const status = classifyStatus(order.statusRaw);
            return (
              <article
                key={order.orderId}
                className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${status.badgeClass}`}
                    >
                      {status.label}
                    </span>
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#EFE8DD] dark:bg-[#26231F] text-[#57534E] dark:text-[#C4BDB3]">
                      {formatMethod(order.paymentMethod)}
                    </span>
                  </div>

                  <h2 className="font-serif text-lg sm:text-xl font-bold text-[#141311] dark:text-[#F5F1EA] truncate">
                    {order.eventTitle}
                  </h2>

                  <p className="text-sm text-[#57534E] dark:text-[#C4BDB3]">
                    {order.packageLabel}
                    {order.hasUnlimitedAddon ? ' · + Jepretan tanpa batas' : ''}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B665E] dark:text-[#A8A29E]">
                    <span className="font-mono">{order.orderId}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyOrderId(order.orderId)}
                      className="font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline cursor-pointer"
                    >
                      {copiedId === order.orderId ? 'Tersalin' : 'Salin ID'}
                    </button>
                    <span>{formatDateWib(order.createdAt)}</span>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0 border-t sm:border-t-0 border-[#E6DDD2] dark:border-[#2E2B26] pt-3 sm:pt-0">
                  <p className="font-mono text-lg sm:text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
                    {formatRupiah(order.amount)}
                  </p>
                  {order.eventSlug && (
                    <Link
                      href={`/dashboard/${order.eventSlug}`}
                      className="min-h-[38px] inline-flex items-center px-3.5 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-xs font-semibold text-[#141311] dark:text-[#F5F1EA] hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition"
                    >
                      Buka acara →
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}