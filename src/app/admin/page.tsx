// Lokasi: src/app/admin/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { createClient, Session } from '@supabase/supabase-js';

let cachedSupabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!cachedSupabase) {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co').trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
    const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key').trim().replace(/^["']+|["']+$/g, '');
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
  level: string;
  source: string;
  message: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

interface AdminOverviewData {
  summary: AdminSummary;
  events: AdminEventItem[];
  payments: AdminPaymentItem[];
  logs: AdminLogItem[];
}

type FetchAdminResult =
  | { ok: true; data: AdminOverviewData }
  | { ok: false; error: string };

const PACKAGE_PRESETS: Record<
  string,
  { label: string; maxGuests: number; shotsPerGuest: number }
> = {
  trial: { label: 'Free Trial', maxGuests: 5, shotsPerGuest: 10 },
  intimate: { label: 'Intimate', maxGuests: 50, shotsPerGuest: 25 },
  grand: { label: 'Grand Wedding', maxGuests: 150, shotsPerGuest: 30 },
  unlimited: { label: 'Unlimited Event', maxGuests: 500, shotsPerGuest: 50 },
};

async function fetchAdminOverview(accessToken: string): Promise<FetchAdminResult> {
  try {
    const res = await fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const json = await res.json();

    if (!res.ok) {
      return {
        ok: false,
        error:
          json.error === 'FORBIDDEN_NOT_ADMIN'
            ? 'Akses ditolak. Email akun ini tidak terdaftar sebagai ADMIN_EMAIL.'
            : 'Gagal memuat data dashboard admin.',
      };
    }

    return { ok: true, data: json as AdminOverviewData };
  } catch {
    return {
      ok: false,
      error: 'Gangguan jaringan saat menghubungi server admin.',
    };
  }
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function AdminOwnerDashboardPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);

  // Navigasi Tab Utama Admin
  const [activeTab, setActiveTab] = useState<'payments' | 'events' | 'logs'>('payments');

  // Filter Pembayaran
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending' | 'failed'>(
    'all'
  );
  const [paymentSearch, setPaymentSearch] = useState<string>('');

  // Filter Acara & Modal Edit Manual
  const [eventSearch, setEventSearch] = useState<string>('');
  const [editingEvent, setEditingEvent] = useState<AdminEventItem | null>(null);
  const [editTier, setEditTier] = useState<string>('intimate');
  const [editMaxGuests, setEditMaxGuests] = useState<number>(50);
  const [editShotsPerGuest, setEditShotsPerGuest] = useState<number>(25);
  const [editExpiresAt, setEditExpiresAt] = useState<string>('');
  const [isSavingEvent, setIsSavingEvent] = useState<boolean>(false);

  // Filter System Logs
  const [logLevelFilter, setLogLevelFilter] = useState<'all' | 'error' | 'warn' | 'info'>(
    'all'
  );

  const accessToken = session?.access_token;

  useEffect(() => {
    getSupabase().auth.getSession().then(({ data: { session: current } }) => {
      setSession(current);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = getSupabase().auth.onAuthStateChange((_ev, updated) => {
      setSession(updated);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    const timer = window.setTimeout(async () => {
      setIsLoadingData(true);
      setFetchError(null);

      const result = await fetchAdminOverview(accessToken);
      if (!active) return;

      if (result.ok) {
        setData(result.data);
      } else {
        setFetchError(result.error);
      }
      setIsLoadingData(false);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [accessToken]);

  const handleRefresh = async () => {
    if (!accessToken) return;
    setIsLoadingData(true);
    setFetchError(null);

    const result = await fetchAdminOverview(accessToken);
    if (result.ok) {
      setData(result.data);
    } else {
      setFetchError(result.error);
    }
    setIsLoadingData(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) setLoginError('Email atau password admin salah.');
  };

  const openEditEventModal = (ev: AdminEventItem) => {
    setEditingEvent(ev);
    setEditTier(ev.packageTier);
    setEditMaxGuests(ev.maxGuests);
    setEditShotsPerGuest(ev.shotsPerGuest);
    const localIso = new Date(ev.expiresAt).toISOString().slice(0, 16);
    setEditExpiresAt(localIso);
  };

  const handlePresetChange = (tier: string) => {
    setEditTier(tier);
    const preset = PACKAGE_PRESETS[tier];
    if (preset) {
      setEditMaxGuests(preset.maxGuests);
      setEditShotsPerGuest(preset.shotsPerGuest);
    }
  };

  const extendExpiryDays = (days: number) => {
    const baseTime = editExpiresAt ? new Date(editExpiresAt).getTime() : Date.now();
    const futureBase = Math.max(baseTime, Date.now());
    const nextIso = new Date(futureBase + days * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);
    setEditExpiresAt(nextIso);
  };

  const handleSaveEventOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !editingEvent) return;

    setIsSavingEvent(true);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          eventId: editingEvent.id,
          packageTier: editTier,
          maxGuests: Number(editMaxGuests),
          shotsPerGuest: Number(editShotsPerGuest),
          expiresAt: editExpiresAt,
        }),
      });

      if (!res.ok) {
        alert('Gagal menyimpan perubahan acara.');
        return;
      }

      setEditingEvent(null);
      await handleRefresh();
    } finally {
      setIsSavingEvent(false);
    }
  };

  const filteredPayments = (data?.payments || []).filter((p) => {
    if (paymentFilter !== 'all' && p.status !== paymentFilter) return false;
    if (!paymentSearch.trim()) return true;
    const q = paymentSearch.toLowerCase();
    return (
      p.orderId.toLowerCase().includes(q) ||
      p.eventTitle.toLowerCase().includes(q) ||
      p.eventSlug.toLowerCase().includes(q) ||
      p.ownerEmail.toLowerCase().includes(q)
    );
  });

  const handleExportPaymentsCsv = () => {
    if (filteredPayments.length === 0) return;

    const headers = [
      'Order ID',
      'Tanggal Transaksi',
      'Judul Acara',
      'Slug',
      'Email Pengantin',
      'Paket',
      'Nominal (IDR)',
      'Status',
      'Metode Pembayaran',
    ];

    const rows = filteredPayments.map((p) => [
      p.orderId,
      new Date(p.createdAt).toLocaleString('id-ID'),
      `"${p.eventTitle.replace(/"/g, '""')}"`,
      p.eventSlug,
      p.ownerEmail,
      p.packageTier.toUpperCase(),
      p.amount,
      p.status.toUpperCase(),
      p.paymentMethod,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredEvents = (data?.events || []).filter((ev) => {
    if (!eventSearch.trim()) return true;
    const q = eventSearch.toLowerCase();
    return (
      ev.title.toLowerCase().includes(q) ||
      ev.slug.toLowerCase().includes(q) ||
      ev.ownerEmail.toLowerCase().includes(q)
    );
  });

  const filteredLogs = (data?.logs || []).filter((log) => {
    if (logLevelFilter === 'all') return true;
    return log.level === logLevelFilter;
  });

  if (authLoading) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
        <p className="text-sm text-neutral-400">Memeriksa sesi administrator...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4"
        >
          <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">
            Owner Portal
          </span>
          <h1 className="text-xl font-bold">Login Pemilik Usaha</h1>
          {loginError && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 p-3 rounded-lg">
              {loginError}
            </p>
          )}
          <input
            type="email"
            required
            placeholder="Email Admin"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-lg text-sm"
          >
            Masuk Dashboard Admin
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
          <div>
            <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              Admin Control Center
            </span>
            <h1 className="text-2xl font-bold mt-0.5">Dashboard Pemilik Usaha</h1>
            <p className="text-xs text-neutral-400 mt-1">Login sebagai: {session.user.email}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="px-3.5 py-2 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 rounded-lg"
            >
              Refresh Data
            </button>
            <button
              type="button"
              onClick={() => getSupabase().auth.signOut()}
              className="px-3.5 py-2 text-xs text-neutral-400 hover:text-white"
            >
              Keluar
            </button>
          </div>
        </div>

        {fetchError ? (
          <div className="bg-red-950/40 border border-red-800 rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm font-bold text-red-400">{fetchError}</p>
            <p className="text-xs text-neutral-400">
              Pastikan variabel ADMIN_EMAIL di .env.local sudah sesuai dengan email akun ini.
            </p>
          </div>
        ) : (
          <>
            {/* 4 Kartu Ringkasan KPI */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
                <p className="text-xs text-neutral-400">Total Omzet Terkonfirmasi</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  {formatRupiah(data?.summary.totalRevenue || 0)}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Dari {data?.summary.paidCount || 0} transaksi lunas
                </p>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
                <p className="text-xs text-neutral-400">Status Transaksi</p>
                <p className="text-2xl font-bold text-white mt-1">
                  {data?.summary.paidCount || 0}{' '}
                  <span className="text-sm font-normal text-neutral-400">Lunas</span>
                </p>
                <p className="text-[11px] text-amber-400 mt-1">
                  {data?.summary.pendingCount || 0} menunggu pembayaran
                </p>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
                <p className="text-xs text-neutral-400">Acara Aktif</p>
                <p className="text-2xl font-bold text-white mt-1">
                  {data?.summary.activeEventsCount || 0}{' '}
                  <span className="text-sm font-normal text-neutral-400">
                    / {data?.summary.totalEventsCount || 0} Total
                  </span>
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Masa aktif belum kedaluwarsa
                </p>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
                <p className="text-xs text-neutral-400">Total Foto & Tamu</p>
                <p className="text-2xl font-bold text-sky-400 mt-1">
                  {data?.summary.totalPhotosCount || 0}{' '}
                  <span className="text-sm font-normal text-neutral-400">Foto</span>
                </p>
                <p className="text-[11px] text-neutral-500 mt-1">
                  {data?.summary.totalGuestsCount || 0} perangkat tamu bergabung
                </p>
              </div>
            </div>

            {/* Navigasi Tab */}
            <div className="flex flex-wrap gap-2 border-b border-neutral-800 pb-3">
              {[
                { key: 'payments', label: `Laporan Omzet & Payment (${data?.payments.length || 0})` },
                { key: 'events', label: `Kontrol Manual Acara (${data?.events.length || 0})` },
                { key: 'logs', label: `System Logs (${data?.logs.length || 0})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key as 'payments' | 'events' | 'logs')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === tab.key
                      ? 'bg-amber-500 text-black'
                      : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {isLoadingData ? (
              <p className="text-sm text-neutral-400 py-12 text-center">Memuat data...</p>
            ) : activeTab === 'payments' ? (
              /* TAB 1: LAPORAN PEMBAYARAN & EXPORT CSV */
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: 'all', label: 'Semua' },
                      { key: 'paid', label: 'Lunas' },
                      { key: 'pending', label: 'Pending' },
                      { key: 'failed', label: 'Gagal/Expired' },
                    ].map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() =>
                          setPaymentFilter(st.key as 'all' | 'paid' | 'pending' | 'failed')
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                          paymentFilter === st.key
                            ? 'bg-neutral-200 text-black'
                            : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Cari Order ID / acara / email..."
                      value={paymentSearch}
                      onChange={(e) => setPaymentSearch(e.target.value)}
                      className="px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-lg text-xs w-56"
                    />
                    <button
                      type="button"
                      disabled={filteredPayments.length === 0}
                      onClick={handleExportPaymentsCsv}
                      className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-lg text-xs disabled:opacity-40"
                    >
                      Export CSV
                    </button>
                  </div>
                </div>

                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-950/60 text-neutral-400 border-b border-neutral-800">
                      <tr>
                        <th className="p-3.5">Order ID & Waktu</th>
                        <th className="p-3.5">Acara & Pengantin</th>
                        <th className="p-3.5">Paket</th>
                        <th className="p-3.5">Nominal</th>
                        <th className="p-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800">
                      {filteredPayments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-neutral-500">
                            Belum ada data transaksi pembayaran.
                          </td>
                        </tr>
                      ) : (
                        filteredPayments.map((pay) => (
                          <tr key={pay.id} className="hover:bg-neutral-800/40">
                            <td className="p-3.5">
                              <p className="font-mono font-semibold text-white">{pay.orderId}</p>
                              <p className="text-[11px] text-neutral-400 mt-0.5">
                                {new Date(pay.createdAt).toLocaleString('id-ID')}
                              </p>
                            </td>
                            <td className="p-3.5">
                              <p className="font-semibold text-neutral-200">{pay.eventTitle}</p>
                              <p className="text-[11px] text-neutral-400">{pay.ownerEmail}</p>
                            </td>
                            <td className="p-3.5 uppercase font-semibold text-amber-400">
                              {pay.packageTier}
                            </td>
                            <td className="p-3.5 font-mono font-bold">
                              {formatRupiah(pay.amount)}
                            </td>
                            <td className="p-3.5">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                                  pay.status === 'paid'
                                    ? 'bg-emerald-500/20 text-emerald-400'
                                    : pay.status === 'pending'
                                    ? 'bg-amber-500/20 text-amber-400'
                                    : 'bg-red-500/20 text-red-400'
                                }`}
                              >
                                {pay.status === 'paid'
                                  ? 'Lunas'
                                  : pay.status === 'pending'
                                  ? 'Pending'
                                  : pay.rawStatus}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeTab === 'events' ? (
              /* TAB 2: KONTROL MANUAL ACARA */
              <div className="space-y-4">
                <div className="flex justify-between items-center gap-3">
                  <p className="text-xs text-neutral-400">
                    Upgrade paket atau perpanjang masa aktif secara manual untuk klien transfer bank.
                  </p>
                  <input
                    type="text"
                    placeholder="Cari nama acara / slug / email..."
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    className="px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-lg text-xs w-64"
                  />
                </div>

                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-950/60 text-neutral-400 border-b border-neutral-800">
                      <tr>
                        <th className="p-3.5">Acara & Link</th>
                        <th className="p-3.5">Pemilik</th>
                        <th className="p-3.5">Paket & Kuota</th>
                        <th className="p-3.5">Penggunaan</th>
                        <th className="p-3.5">Masa Aktif</th>
                        <th className="p-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800">
                      {filteredEvents.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-neutral-500">
                            Tidak ada acara ditemukan.
                          </td>
                        </tr>
                      ) : (
                        filteredEvents.map((ev) => {
                          const isExpired = new Date(ev.expiresAt) <= new Date();
                          return (
                            <tr key={ev.id} className="hover:bg-neutral-800/40">
                              <td className="p-3.5">
                                <p className="font-semibold text-white">{ev.title}</p>
                                <p className="text-[11px] font-mono text-amber-400">
                                  /e/{ev.slug}
                                </p>
                              </td>
                              <td className="p-3.5 text-neutral-300">{ev.ownerEmail}</td>
                              <td className="p-3.5">
                                <span className="uppercase font-bold text-neutral-200">
                                  {ev.packageTier}
                                </span>
                                <p className="text-[11px] text-neutral-400">
                                  Maks {ev.maxGuests} tamu • {ev.shotsPerGuest} foto/tamu
                                </p>
                              </td>
                              <td className="p-3.5">
                                <p className="text-neutral-200">
                                  {ev.activeGuests} / {ev.maxGuests} tamu
                                </p>
                                <p className="text-[11px] text-neutral-400">
                                  {ev.totalPhotos} foto tersimpan
                                </p>
                              </td>
                              <td className="p-3.5">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isExpired
                                      ? 'bg-red-500/20 text-red-400'
                                      : 'bg-emerald-500/20 text-emerald-400'
                                  }`}
                                >
                                  {isExpired ? 'Kedaluwarsa' : 'Aktif'}
                                </span>
                                <p className="text-[11px] text-neutral-400 mt-0.5">
                                  s/d {new Date(ev.expiresAt).toLocaleDateString('id-ID')}
                                </p>
                              </td>
                              <td className="p-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => openEditEventModal(ev)}
                                  className="px-3 py-1.5 bg-neutral-800 hover:bg-amber-500 hover:text-black rounded-lg font-semibold transition"
                                >
                                  Atur Paket
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* TAB 3: SYSTEM LOGS */
              <div className="space-y-4">
                <div className="flex gap-1.5">
                  {[
                    { key: 'all', label: 'Semua Log' },
                    { key: 'error', label: 'Error' },
                    { key: 'warn', label: 'Warning' },
                    { key: 'info', label: 'Info' },
                  ].map((lvl) => (
                    <button
                      key={lvl.key}
                      type="button"
                      onClick={() =>
                        setLogLevelFilter(lvl.key as 'all' | 'error' | 'warn' | 'info')
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        logLevelFilter === lvl.key
                          ? 'bg-neutral-200 text-black'
                          : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {filteredLogs.length === 0 ? (
                    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-8 text-center text-xs text-neutral-500">
                      Belum ada catatan log pada kategori ini.
                    </div>
                  ) : (
                    filteredLogs.map((log) => (
                      <div
                        key={log.id}
                        className="bg-neutral-900 border border-neutral-800 rounded-xl p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded uppercase font-mono text-[10px] font-bold ${
                                log.level === 'error'
                                  ? 'bg-red-500/20 text-red-400'
                                  : log.level === 'warn'
                                  ? 'bg-amber-500/20 text-amber-400'
                                  : 'bg-sky-500/20 text-sky-400'
                              }`}
                            >
                              {log.level}
                            </span>
                            <span className="font-mono text-neutral-400">[{log.source}]</span>
                            <span className="font-medium text-white">{log.message}</span>
                          </div>
                          <span className="text-[11px] text-neutral-500">
                            {new Date(log.createdAt).toLocaleString('id-ID')}
                          </span>
                        </div>

                        {log.metadata && Object.keys(log.metadata).length > 0 && (
                          <pre className="bg-neutral-950 border border-neutral-800 rounded-lg p-2.5 text-[11px] text-neutral-300 overflow-x-auto">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* MODAL KONTROL MANUAL ACARA */}
      {editingEvent && (
        <div
          onClick={() => setEditingEvent(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEventOverride}
            className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div>
              <span className="text-xs uppercase tracking-wider text-amber-400 font-bold">
                Kontrol Manual Acara
              </span>
              <h2 className="text-lg font-bold mt-0.5">{editingEvent.title}</h2>
              <p className="text-xs text-neutral-400 font-mono">/e/{editingEvent.slug}</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-neutral-300 font-medium">Pilih Paket</label>
              <select
                value={editTier}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
              >
                {Object.entries(PACKAGE_PRESETS).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label} ({info.maxGuests} tamu, {info.shotsPerGuest} foto/tamu)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-neutral-300 font-medium">Maksimal Tamu</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editMaxGuests}
                  onChange={(e) => setEditMaxGuests(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-neutral-300 font-medium">
                  Jepretan / Tamu
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editShotsPerGuest}
                  onChange={(e) => setEditShotsPerGuest(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-neutral-300 font-medium">
                  Berlaku Sampai
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => extendExpiryDays(7)}
                    className="px-2 py-0.5 bg-neutral-800 hover:bg-neutral-700 rounded text-[11px]"
                  >
                    +7 Hari
                  </button>
                  <button
                    type="button"
                    onClick={() => extendExpiryDays(30)}
                    className="px-2 py-0.5 bg-neutral-800 hover:bg-neutral-700 rounded text-[11px]"
                  >
                    +30 Hari
                  </button>
                </div>
              </div>
              <input
                type="datetime-local"
                required
                value={editExpiresAt}
                onChange={(e) => setEditExpiresAt(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-lg text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="px-4 py-2 text-xs text-neutral-400 hover:text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingEvent}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg text-xs disabled:opacity-50"
              >
                {isSavingEvent ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}