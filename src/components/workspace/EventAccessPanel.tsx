'use client';

import React, { useEffect, useState } from 'react';
import type { AlbumAccessMode } from '@/lib/kuma-pricing';
import type { EventStatusKey, HostEventSummary } from '@/lib/kuma-events';

interface EventAccessPanelProps {
  slug: string;
}

const ACCESS_MODES: {
  mode: AlbumAccessMode;
  label: string;
  desc: string;
}[] = [
  {
    mode: 'scheduled',
    label: 'Ikuti Jadwal',
    desc: 'Otomatis buka di hari acara sampai H+1 (2 hari).',
  },
  {
    mode: 'force_open',
    label: 'Buka Manual',
    desc: 'Aktif terus untuk uji coba atau perpanjangan dadakan.',
  },
  {
    mode: 'force_closed',
    label: 'Tutup Sementara',
    desc: 'Jeda kamera & album tamu tanpa menghapus foto.',
  },
];

const STATUS_BADGES: Record<EventStatusKey, string> = {
  open: 'bg-[#6E7A67]/15 border-[#6E7A67]/35 text-[#4D5A47]',
  scheduled: 'bg-amber-500/15 border-amber-500/35 text-amber-900',
  closed: 'bg-[#1C1B19]/10 border-[#1C1B19]/20 text-[#44403C]',
  expired: 'bg-[#B83A2D]/15 border-[#B83A2D]/35 text-[#9E2F24]',
};

function formatWibDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(date) + ' WIB'
    );
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function EventAccessPanel({ slug }: EventAccessPanelProps) {
  const [eventData, setEventData] = useState<HostEventSummary | null>(null);
  const [schemaMigrated, setSchemaMigrated] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingField, setSavingField] = useState<'access' | 'likes' | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    fetch(`/api/events/${encodeURIComponent(slug)}/settings`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !json?.event) {
          setFeedback({
            type: 'error',
            text: json?.error || 'Gagal memuat status akses acara.',
          });
          return;
        }
        setEventData(json.event as HostEventSummary);
        setSchemaMigrated(json.schemaMigrated !== false);
      })
      .catch(() => {
        if (!cancelled) {
          setFeedback({
            type: 'error',
            text: 'Koneksi bermasalah saat memuat status akses acara.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const patchSettings = async (
    payload: { albumAccessMode?: AlbumAccessMode; allowLikes?: boolean },
    field: 'access' | 'likes',
    successMessage: (updated: HostEventSummary) => string
  ) => {
    setFeedback(null);
    setSavingField(field);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(slug)}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.event) {
        setFeedback({
          type: 'error',
          text: json?.error || 'Gagal menyimpan pengaturan akses.',
        });
        return;
      }

      const updated = json.event as HostEventSummary;
      setEventData(updated);
      setSchemaMigrated(json.schemaMigrated !== false);
      setFeedback({
        type: 'success',
        text: successMessage(updated),
      });
      window.setTimeout(() => {
        setFeedback((prev) => (prev?.type === 'success' ? null : prev));
      }, 3000);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Koneksi bermasalah. Coba ulangi beberapa saat lagi.',
      });
    } finally {
      setSavingField(null);
    }
  };

  if (loading) {
    return (
      <section className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-8">
        <p className="text-xs text-[#57534E]">Memuat kontrol akses kamera...</p>
      </section>
    );
  }

  if (!eventData) {
    return feedback ? (
      <section
        role="alert"
        className="bg-[#B83A2D]/10 border border-[#B83A2D]/30 rounded-2xl px-4 py-3 text-xs text-[#9E2F24]"
      >
        {feedback.text}
      </section>
    ) : null;
  }

  const isExpired = eventData.computedStatus.status === 'expired';
  const openLabel = formatWibDateTime(eventData.computedStatus.cameraOpensAt);
  const closeLabel = formatWibDateTime(eventData.computedStatus.cameraClosesAt);

  return (
    <section className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#B83A2D] font-semibold">
            Kontrol Kamera & Interaksi Tamu
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1B19]">
            Akses Kamera & Suka Foto
          </h2>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Perubahan di sini langsung berlaku untuk halaman kamera tamu (`/e/{slug}`).
          </p>
        </div>

        <span
          className={`text-xs font-semibold px-3 py-1.5 rounded-full border shrink-0 ${
            STATUS_BADGES[eventData.computedStatus.status]
          }`}
        >
          {eventData.computedStatus.label}
        </span>
      </div>

      {!schemaMigrated && (
        <p className="text-xs text-amber-900 bg-amber-500/15 border border-amber-500/35 p-3 rounded-xl">
          Kolom database baru belum terdeteksi. Jalankan migrasi SQL Supabase terlebih dahulu.
        </p>
      )}

      {feedback && (
        <p
          role="status"
          className={`text-xs p-3 rounded-xl font-semibold border ${
            feedback.type === 'error'
              ? 'bg-[#B83A2D]/10 border-[#B83A2D]/30 text-[#9E2F24]'
              : 'bg-[#6E7A67]/15 border-[#6E7A67]/30 text-[#4D5A47]'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Pilihan mode akses kamera */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {ACCESS_MODES.map((opt) => {
            const active = eventData.albumAccessMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                aria-pressed={active}
                disabled={!schemaMigrated || isExpired || savingField !== null}
                onClick={() =>
                  patchSettings(
                    { albumAccessMode: opt.mode },
                    'access',
                    (updated) =>
                      `Status akses kamera diperbarui: ${updated.computedStatus.label}.`
                  )
                }
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#F7F4EF] border-[#B83A2D] ring-2 ring-[#B83A2D]/20'
                    : 'bg-[#F7F4EF]/70 border-[#DFD9CE] hover:border-[#1C1B19]/40'
                }`}
              >
                <p className="text-xs font-bold text-[#1C1B19]">
                  {savingField === 'access' && active ? 'Menyimpan...' : opt.label}
                </p>
                <p className="text-[11px] text-[#57534E] mt-1 leading-snug">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>

        {(openLabel || closeLabel) && (
          <p className="text-[11px] font-mono text-[#57534E] pt-0.5">
            Jadwal otomatis: {openLabel || '—'} s/d {closeLabel || '—'}
          </p>
        )}
      </div>

      {/* Toggle Izinkan Suka (Like) Foto */}
      <div className="pt-4 border-t border-[#DFD9CE] flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#1C1B19]">
            Izinkan tamu menyukai foto (Like)
          </p>
          <p className="text-[11px] text-[#57534E]">
            Aktifkan agar preferensi Like tersimpan untuk galeri acara ini.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={eventData.allowLikes}
          aria-label="Izinkan tamu menyukai foto"
          disabled={!schemaMigrated || savingField !== null}
          onClick={() =>
            patchSettings(
              { allowLikes: !eventData.allowLikes },
              'likes',
              (updated) =>
                updated.allowLikes
                  ? 'Fitur suka foto diaktifkan.'
                  : 'Fitur suka foto dinonaktifkan.'
            )
          }
          className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
            eventData.allowLikes ? 'bg-[#B83A2D]' : 'bg-[#CFC6B8]'
          }`}
        >
          <span
            className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-[#FFFDF9] shadow transition-transform ${
              eventData.allowLikes ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </section>
  );
}