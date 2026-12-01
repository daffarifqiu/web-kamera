'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient, Session } from '@supabase/supabase-js';
import { KUMA_PACKAGES, PackageTierId, getPackageById } from '../../lib/packages';

let cachedSupabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!cachedSupabase) {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co')
      .trim()
      .replace(/^["']+|["']+$/g, '')
      .replace(/\/+$/, '');
    const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key')
      .trim()
      .replace(/^["']+|["']+$/g, '');
    cachedSupabase = createClient(url, key);
  }
  return cachedSupabase;
}

interface AdminSummary {
  totalRevenue: number;
  paidCount: number;
  pendingCount: number;
  activeEventsCount: number;
  totalEventsCount: number;
  totalPhotosCount: number;
  totalGuestsCount: number;
}

interface AdminEventItem {
  id: string;
  slug: string;
  title: string;
  ownerEmail: string;
  eventDate: string | null;
  packageTier: string;
  maxGuests: number;
  shotsPerGuest: number;
  guestGalleryMode: string;
  expiresAt: string;
  createdAt: string;
  activeGuests: number;
  totalPhotos: number;
}

interface AdminPaymentItem {
  id: string;
  orderId: string;
  eventId: string | null;
  eventTitle: string;
  eventSlug: string;
  ownerEmail: string;
  packageTier: string;
  amount: number;
  status: 'paid' | 'pending' | 'failed';
  rawStatus: string;
  paymentMethod: string;
  paidAt: string | null;
  createdAt: string;
}

interface AdminLogItem {
  id: string;
  level?: string;
  source?: string;
  message?: string;
  created_at: string;
}

interface OverviewResponse {
  summary: AdminSummary;
  events: AdminEventItem[];
  payments: AdminPaymentItem[];
  logs?: AdminLogItem[];
}

function formatRupiah(amount: number): string {
  return 'Rp ' + (Number(amount) || 0).toLocaleString('id-ID');
}

export default function KumaAdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submittingLogin, setSubmittingLogin] = useState<boolean>(false);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'events' | 'payments' | 'logs'>('events');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [overrideTierByEvent, setOverrideTierByEvent] = useState<
    Record<string, PackageTierId>
  >({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadOverview = useCallback(async (accessToken: string) => {
    setLoadingOverview(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setAdminError('Akun ini tidak memiliki izin akses Panel Admin kuma.');
        } else {
          setAdminError(json.error || 'Gagal memuat ringkasan admin.');
        }
        return;
      }

      setOverview(json as OverviewResponse);
      const nextMap: Record<string, PackageTierId> = {};
      for (const ev of (json as OverviewResponse).events || []) {
        const matched = KUMA_PACKAGES.find((p) => p.id === ev.packageTier);
        nextMap[ev.id] = matched ? matched.id : 'pax_50';
      }
      setOverrideTierByEvent(nextMap);
    } catch {
      setAdminError('Terjadi gangguan jaringan saat memuat data admin.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (!session?.access_token) return;
    void loadOverview(session.access_token);
  }, [session?.access_token, loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSubmittingLogin(true);
    try {
      const { error } = await getSupabase().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setLoginError('Email atau password admin tidak sesuai.');
      }
    } catch {
      setLoginError('Gagal terhubung ke layanan autentikasi.');
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleLogout = async () => {
    await getSupabase().auth.signOut();
    setOverview(null);
    setAdminError(null);
  };

  const handleOverridePackage = async (eventId: string, slug: string) => {
    if (!session?.access_token) return;
    const targetTier = overrideTierByEvent[eventId] || 'pax_50';
    setBusyKey(`ev-${eventId}`);
    setActionNotice(null);

    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'override_package',
          eventId,
          slug,
          packageTier: targetTier,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setActionNotice(`Paket acara /${slug} diperbarui ke ${getPackageById(targetTier).name}.`);
        await loadOverview(session.access_token);
      } else {
        setActionNotice(json.error || 'Endpoint override belum aktif pada API admin.');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmPayment = async (paymentId: string, orderId: string) => {
    if (!session?.access_token) return;
    setBusyKey(`pay-${paymentId}`);
    setActionNotice(null);

    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'confirm_payment',
          paymentId,
          orderId,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setActionNotice(`Transaksi ${orderId} ditandai LUNAS.`);
        await loadOverview(session.access_token);
      } else {
        setActionNotice(json.error || 'Konfirmasi manual belum diaktifkan pada API admin.');
      }
    } finally {
      setBusyKey(null);
    }
  };

  if (authLoading) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center">
        <p className="text-xs font-mono text-[#57534E]">Memeriksa sesi owner...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 space-y-4 shadow-xl"
        >
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#B83A2D] font-bold">
              OWNER CONSOLE
            </span>
            <h1 className="font-serif text-3xl mt-1">
              kuma<span className="text-[#B83A2D]">.</span> Admin
            </h1>
            <p className="text-xs text-[#57534E] mt-1">
              Masuk memakai akun pengelola platform yang terdaftar.
            </p>
          </div>

          {loginError && (
            <p className="text-xs text-[#B83A2D] bg-[#B83A2D]/10 border border-[#B83A2D]/30 p-3 rounded-xl">
              {loginError}
            </p>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold">Email Admin</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submittingLogin}
            className="w-full py-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] font-semibold text-xs transition"
          >
            {submittingLogin ? 'Memverifikasi...' : 'Masuk Panel Admin'}
          </button>
        </form>
      </main>
    );
  }

  if (adminError) {
    return (
      <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-7 text-center space-y-4">
          <h1 className="font-serif text-3xl text-[#B83A2D]">Akses Ditolak</h1>
          <p className="text-xs text-[#57534E] leading-relaxed">{adminError}</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="px-5 py-2.5 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-xs font-semibold"
            >
              Keluar / Ganti Akun
            </button>
            <Link
              href="/"
              className="px-5 py-2.5 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] text-xs font-semibold"
            >
              Beranda
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const summary = overview?.summary || {
    totalRevenue: 0,
    paidCount: 0,
    pendingCount: 0,
    activeEventsCount: 0,
    totalEventsCount: 0,
    totalPhotosCount: 0,
    totalGuestsCount: 0,
  };
  const events = overview?.events || [];
  const payments = overview?.payments || [];
  const logs = overview?.logs || [];

  const q = searchTerm.trim().toLowerCase();
  const filteredEvents = q
    ? events.filter(
        (ev) =>
          ev.title.toLowerCase().includes(q) ||
          ev.slug.toLowerCase().includes(q) ||
          ev.ownerEmail.toLowerCase().includes(q)
      )
    : events;

  const filteredPayments = q
    ? payments.filter(
        (pay) =>
          pay.orderId.toLowerCase().includes(q) ||
          pay.eventSlug.toLowerCase().includes(q) ||
          pay.ownerEmail.toLowerCase().includes(q)
      )
    : payments;

  return (
    <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] pb-16">
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur border-b border-[#DFD9CE]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-bold text-xl">
              kuma<span className="text-[#B83A2D]">.</span>
            </Link>
            <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-[#57534E]">
              ADMIN CONSOLE
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => session?.access_token && void loadOverview(session.access_token)}
              className="px-3.5 py-1.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-xs font-semibold hover:border-[#1C1B19]"
            >
              {loadingOverview ? 'Memuat...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-xs font-semibold hover:bg-[#B83A2D] transition"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 space-y-6">
        {actionNotice && (
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl px-4 py-3 text-xs font-medium flex items-center justify-between">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-[#57534E] font-bold ml-4"
            >
              ✕
            </button>
          </div>
        )}

        {/* 5 Kartu KPI */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 col-span-2 md:col-span-1">
            <p className="text-[11px] font-mono text-[#57534E]">PENDAPATAN LUNAS</p>
            <p className="font-serif text-2xl sm:text-3xl mt-1 text-[#1C1B19]">
              {formatRupiah(summary.totalRevenue)}
            </p>
            <p className="text-[11px] text-[#6E7A67]">{summary.paidCount} transaksi</p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
            <p className="text-[11px] font-mono text-[#57534E]">ACARA AKTIF</p>
            <p className="font-serif text-3xl mt-1">
              {summary.activeEventsCount}{' '}
              <span className="font-sans text-xs text-[#57534E]">
                / {summary.totalEventsCount}
              </span>
            </p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
            <p className="text-[11px] font-mono text-[#57534E]">TOTAL FOTO HD</p>
            <p className="font-serif text-3xl mt-1">{summary.totalPhotosCount}</p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
            <p className="text-[11px] font-mono text-[#57534E]">SESI TAMU</p>
            <p className="font-serif text-3xl mt-1">{summary.totalGuestsCount}</p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
            <p className="text-[11px] font-mono text-[#57534E]">PENDING BAYAR</p>
            <p className="font-serif text-3xl mt-1 text-[#B83A2D]">{summary.pendingCount}</p>
          </div>
        </div>

        {/* Filter & Tab */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFD9CE] pb-3">
          <div className="flex items-center gap-2">
            {[
              { id: 'events', label: `Acara (${events.length})` },
              { id: 'payments', label: `Pembayaran (${payments.length})` },
              { id: 'logs', label: `Log Sistem (${logs.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
                  activeTab === t.id
                    ? 'bg-[#1C1B19] text-[#F7F4EF]'
                    : 'bg-[#EFECE6] text-[#57534E] hover:text-[#1C1B19]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Cari slug, judul acara, email, atau order ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-4 py-2 rounded-full bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none w-full sm:w-72"
          />
        </div>

        {/* TAB ACARA */}
        {activeTab === 'events' && (
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DFD9CE] font-mono text-[11px] text-[#57534E]">
                  <th className="py-3.5 px-4">ACARA / SLUG</th>
                  <th className="py-3.5 px-4">HOST</th>
                  <th className="py-3.5 px-4">STATISTIK</th>
                  <th className="py-3.5 px-4">PAKET AKTIF</th>
                  <th className="py-3.5 px-4">OVERRIDE PAKET</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFD9CE]">
                {filteredEvents.map((ev) => {
                  const pkg = getPackageById(ev.packageTier);
                  return (
                    <tr key={ev.id} className="hover:bg-[#F7F4EF]/60">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#1C1B19]">{ev.title}</p>
                        <div className="flex items-center gap-2 font-mono text-[11px] text-[#57534E] mt-0.5">
                          <span>/{ev.slug}</span>
                          <Link
                            href={`/dashboard/${ev.slug}`}
                            className="text-[#B83A2D] underline"
                          >
                            Dashboard
                          </Link>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#57534E]">{ev.ownerEmail}</td>
                      <td className="py-3.5 px-4 font-mono">
                        {ev.activeGuests}/
                        {ev.maxGuests >= 999999 ? '∞' : ev.maxGuests} tamu •{' '}
                        {ev.totalPhotos} foto
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] font-mono text-[11px] font-semibold">
                          {pkg.name}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={overrideTierByEvent[ev.id] || 'pax_50'}
                            onChange={(e) =>
                              setOverrideTierByEvent((prev) => ({
                                ...prev,
                                [ev.id]: e.target.value as PackageTierId,
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-[11px]"
                          >
                            {KUMA_PACKAGES.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleOverridePackage(ev.id, ev.slug)}
                            disabled={busyKey === `ev-${ev.id}`}
                            className="px-3 py-1.5 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-[11px] font-semibold transition"
                          >
                            Terapkan
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEvents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#57534E]">
                      Tidak ada data acara ditemukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB PEMBAYARAN */}
        {activeTab === 'payments' && (
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DFD9CE] font-mono text-[11px] text-[#57534E]">
                  <th className="py-3.5 px-4">ORDER ID</th>
                  <th className="py-3.5 px-4">ACARA</th>
                  <th className="py-3.5 px-4">PAKET</th>
                  <th className="py-3.5 px-4">NOMINAL</th>
                  <th className="py-3.5 px-4">STATUS</th>
                  <th className="py-3.5 px-4">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFD9CE]">
                {filteredPayments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-[#F7F4EF]/60">
                    <td className="py-3.5 px-4 font-mono text-[11px]">{pay.orderId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold">{pay.eventTitle}</p>
                      <p className="font-mono text-[11px] text-[#57534E]">/{pay.eventSlug}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px]">{pay.packageTier}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold">
                      {formatRupiah(pay.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold ${
                          pay.status === 'paid'
                            ? 'bg-[#6E7A67]/20 text-[#6E7A67]'
                            : pay.status === 'pending'
                            ? 'bg-amber-400/20 text-amber-800'
                            : 'bg-[#B83A2D]/15 text-[#B83A2D]'
                        }`}
                      >
                        {pay.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {pay.status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => void handleConfirmPayment(pay.id, pay.orderId)}
                          disabled={busyKey === `pay-${pay.id}`}
                          className="px-3 py-1.5 rounded-full bg-[#6E7A67] text-[#F7F4EF] text-[11px] font-semibold"
                        >
                          Konfirmasi Lunas
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#57534E]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredPayments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#57534E]">
                      Belum ada catatan transaksi pembayaran.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB LOG SISTEM */}
        {activeTab === 'logs' && (
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-5 space-y-2.5">
            {logs.length === 0 ? (
              <p className="text-xs text-[#57534E] text-center py-6">
                Belum ada catatan log sistem.
              </p>
            ) : (
              logs.map((lg) => (
                <div
                  key={lg.id}
                  className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#EFECE6] font-bold mr-2">
                      {(lg.level || 'INFO').toUpperCase()}
                    </span>
                    <span className="font-semibold">{lg.message}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#57534E] shrink-0">
                    {lg.source || 'system'}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </main>
  );
}