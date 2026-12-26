'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AlbumAccessMode } from '@/lib/kuma-pricing';
import type { EventStatusKey, HostEventSummary } from '@/lib/kuma-events';

interface DashboardClientProps {
  initialEvents: HostEventSummary[];
  schemaMigrated?: boolean;
  loadError?: string | null;
}

type StatusFilter = 'all' | EventStatusKey;

const FILTER_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'open', label: 'Buka' },
  { key: 'scheduled', label: 'Terjadwal' },
  { key: 'closed', label: 'Ditutup' },
  { key: 'expired', label: 'Berakhir' },
];

const STATUS_BADGE_CLASSES: Record<EventStatusKey, string> = {
  open: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300',
  scheduled: 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300',
  closed:
    'bg-[#EFE8DD] dark:bg-[#26231F] border-[#DFD6C7] dark:border-[#3A352E] text-[#57534E] dark:text-[#C4BDB3]',
  expired:
    'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]',
};

const ACCESS_QUICK_OPTIONS: { mode: AlbumAccessMode; label: string }[] = [
  { mode: 'scheduled', label: 'Jadwal' },
  { mode: 'force_open', label: 'Buka' },
  { mode: 'force_closed', label: 'Tutup' },
];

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

function formatEventDateId(ymd: string | null): string {
  if (!ymd) return 'Tanggal belum diatur';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  if (!match) return ymd;
  const year = Number(match[1]);
  const month = ID_MONTHS[Number(match[2]) - 1] ?? '';
  const day = Number(match[3]);
  return `${day} ${month} ${year}`;
}

export function DashboardClient({
  initialEvents,
  schemaMigrated = true,
  loadError = null,
}: DashboardClientProps) {
  const router = useRouter();
  const [events, setEvents] = useState<HostEventSummary[]>(initialEvents);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const metrics = useMemo(() => {
    const totalEvents = events.length;
    const activeEvents = events.filter((e) => e.computedStatus.isOpen).length;
    const totalPhotos = events.reduce((sum, e) => sum + e.photoCount, 0);
    const totalGuests = events.reduce((sum, e) => sum + e.guestCount, 0);
    return { totalEvents, activeEvents, totalPhotos, totalGuests };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== 'all' && ev.computedStatus.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.slug.toLowerCase().includes(q) ||
        ev.tier.shortLabel.toLowerCase().includes(q)
      );
    });
  }, [events, searchQuery, statusFilter]);

  const handleCopyCameraLink = async (slug: string) => {
    try {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/e/${slug}`;
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Gagal menyalin link kamera. Silakan salin manual dari halaman acara.',
      });
    }
  };

  const handleQuickAccessMode = async (
    slug: string,
    mode: AlbumAccessMode
  ) => {
    setActionFeedback(null);
    setUpdatingSlug(slug);
    try {
      const res = await fetch(`/api/events/${slug}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ albumAccessMode: mode }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.event) {
        setActionFeedback({
          type: 'error',
          text: json?.error || 'Gagal memperbarui status akses acara.',
        });
        return;
      }

      const updated = json.event as HostEventSummary;
      setEvents((prev) =>
        prev.map((item) => (item.slug === slug ? updated : item))
      );
      setActionFeedback({
        type: 'success',
        text: `Akses "${updated.title}" diperbarui menjadi: ${updated.computedStatus.label}.`,
      });
      router.refresh();
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Koneksi bermasalah. Coba ulangi beberapa saat lagi.',
      });
    } finally {
      setUpdatingSlug(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header halaman */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#141311] dark:text-[#F5F1EA]">
            Acara Kamu
          </h1>
          <p className="text-sm sm:text-base text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
            Pantau foto tamu, bagikan link kamera, dan atur buka-tutup album dalam satu tempat.
          </p>
        </div>

        <Link
          href="/create"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm shrink-0"
        >
          <span aria-hidden="true">+</span>
          <span>Buat acara baru</span>
        </Link>
      </div>

      {/* Peringatan migrasi atau gagal muat */}
      {loadError && (
        <div
          role="alert"
          className="rounded-xl px-4 py-3 text-sm border bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]"
        >
          {loadError}
        </div>
      )}

      {!schemaMigrated && (
        <div className="rounded-xl px-4 py-3 text-sm border bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200">
          Beberapa fitur baru (seperti tombol buka/tutup manual dan suka foto) membutuhkan pembaruan database Supabase.
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-sm border flex items-center justify-between gap-3 ${
            actionFeedback.type === 'error'
              ? 'bg-[#AD5D4E]/10 border-[#AD5D4E]/35 text-[#8D3D2F] dark:text-[#F09A8A]'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-xs font-semibold underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Ringkasan metrik */}
      {events.length > 0 && (
        <section
          aria-label="Ringkasan acara"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Total acara
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              {metrics.totalEvents}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Sedang buka
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400">
              {metrics.activeEvents}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Foto terkumpul
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              {metrics.totalPhotos}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
              Tamu bergabung
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              {metrics.totalGuests}
            </p>
          </div>
        </section>
      )}

      {/* Pencarian & filter status */}
      {events.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {FILTER_OPTIONS.map((opt) => {
              const isActive = statusFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    isActive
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
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul atau link acara..."
            aria-label="Cari acara"
            className="w-full md:w-72 h-10 px-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#1C1A17] border border-[#DFD6C7] dark:border-[#322F29] text-sm text-[#141311] dark:text-[#F5F1EA] placeholder:text-[#8E887E] focus:outline-none focus:border-[#AD5D4E] focus:ring-2 focus:ring-[#AD5D4E]/20 transition"
          />
        </div>
      )}

      {/* Daftar acara / empty state */}
      {events.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#DFD6C7] dark:border-[#3A352E] bg-[#FFFDF9] dark:bg-[#1C1A17] px-6 py-14 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#AD5D4E]/12 text-[#AD5D4E] dark:text-[#E08A79] flex items-center justify-center">
            <svg
              className="w-7 h-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 8a2 2 0 012-2h2.2l1.4-2h6.8l1.4 2H19a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V8z"
              />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-serif text-2xl font-bold text-[#141311] dark:text-[#F5F1EA]">
              Belum ada acara dibuat
            </h2>
            <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
              Buat ruang kamera pertama dalam beberapa langkah — gratis dicoba untuk 5 tamu terdekat sebelum hari-H.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/create"
              className="min-h-[44px] inline-flex items-center justify-center px-6 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm"
            >
              + Buat acara pertama
            </Link>
          </div>
        </section>
      ) : filteredEvents.length === 0 ? (
        <section className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] px-6 py-12 text-center space-y-2">
          <p className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA]">
            Tidak ada acara yang cocok
          </p>
          <p className="text-sm text-[#6B665E] dark:text-[#A8A29E]">
            Coba ubah kata kunci pencarian atau pilih filter status lain.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
            className="mt-2 min-h-[38px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-xs font-semibold hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] cursor-pointer"
          >
            Reset filter
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {filteredEvents.map((ev) => {
            const isUnlimited = ev.maxGuests >= 999999;
            const guestPct = isUnlimited
              ? 0
              : Math.min(
                  100,
                  Math.round((ev.guestCount / Math.max(1, ev.maxGuests)) * 100)
                );
            const isUpdating = updatingSlug === ev.slug;
            const isExpired = ev.computedStatus.status === 'expired';

            return (
              <article
                key={ev.id}
                className="rounded-2xl border border-[#E6DDD2] dark:border-[#2E2B26] bg-[#FFFDF9] dark:bg-[#1C1A17] p-5 shadow-sm flex flex-col gap-4"
              >
                {/* Baris atas: badge status + paket */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                      STATUS_BADGE_CLASSES[ev.computedStatus.status]
                    }`}
                  >
                    {ev.computedStatus.label}
                  </span>
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#EFE8DD] dark:bg-[#26231F] text-[#57534E] dark:text-[#C4BDB3]">
                    {ev.tier.shortLabel}
                  </span>
                </div>

                {/* Judul, tanggal, & link */}
                <div className="space-y-1">
                  <h2 className="font-serif text-xl font-bold text-[#141311] dark:text-[#F5F1EA] leading-snug">
                    {ev.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6B665E] dark:text-[#A8A29E]">
                    {formatEventDateId(ev.eventDate)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <code className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[#F7F4EF] dark:bg-[#141311] border border-[#E6DDD2] dark:border-[#2E2B26] text-[#57534E] dark:text-[#C4BDB3]">
                      /e/{ev.slug}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyCameraLink(ev.slug)}
                      className="text-xs font-semibold text-[#AD5D4E] dark:text-[#E08A79] hover:underline cursor-pointer"
                    >
                      {copiedSlug === ev.slug ? 'Link tersalin' : 'Salin link'}
                    </button>
                  </div>
                </div>

                {/* Statistik foto & kuota tamu */}
                <div className="rounded-xl bg-[#F7F4EF] dark:bg-[#141311] border border-[#E6DDD2] dark:border-[#2E2B26] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="text-[#6B665E] dark:text-[#A8A29E]">
                      Foto terkumpul
                    </span>
                    <span className="font-mono font-semibold text-[#141311] dark:text-[#F5F1EA]">
                      {ev.photoCount} foto
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-[#6B665E] dark:text-[#A8A29E]">
                        Tamu bergabung
                      </span>
                      <span className="font-mono font-semibold text-[#141311] dark:text-[#F5F1EA]">
                        {isUnlimited
                          ? `${ev.guestCount} tamu`
                          : `${ev.guestCount} / ${ev.maxGuests}`}
                      </span>
                    </div>
                    {!isUnlimited && (
                      <div className="h-1.5 w-full rounded-full bg-[#E6DDD2] dark:bg-[#2E2B26] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#AD5D4E] transition-all"
                          style={{ width: `${guestPct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Kontrol cepat akses kamera & album */}
                {schemaMigrated && !isExpired && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#6B665E] dark:text-[#A8A29E]">
                      Akses kamera tamu
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EFE8DD] dark:bg-[#221F1B] border border-[#E6DDD2] dark:border-[#2E2B26]">
                      {ACCESS_QUICK_OPTIONS.map((opt) => {
                        const selected = ev.albumAccessMode === opt.mode;
                        return (
                          <button
                            key={opt.mode}
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              handleQuickAccessMode(ev.slug, opt.mode)
                            }
                            className={`min-h-[34px] rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-60 ${
                              selected
                                ? 'bg-[#FFFDF9] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] shadow-sm'
                                : 'text-[#6B665E] dark:text-[#A8A29E] hover:text-[#141311] dark:hover:text-[#F5F1EA]'
                            }`}
                          >
                            {isUpdating && selected ? '...' : opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tombol aksi */}
                <div className="mt-auto pt-1 flex flex-wrap gap-2">
                  <Link
                    href={`/dashboard/${ev.slug}`}
                    className="flex-1 min-w-[140px] min-h-[42px] inline-flex items-center justify-center rounded-xl bg-[#1A1916] hover:bg-[#33302B] text-[#FFFDF9] dark:bg-[#F5F1EA] dark:hover:bg-[#E6DFD3] dark:text-[#141311] text-sm font-semibold transition"
                  >
                    Kelola acara
                  </Link>
                  <Link
                    href={`/e/${ev.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] inline-flex items-center justify-center px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] text-sm font-semibold text-[#141311] dark:text-[#F5F1EA] hover:bg-[#EFE8DD] dark:hover:bg-[#26231F] transition"
                  >
                    Kamera ↗
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}