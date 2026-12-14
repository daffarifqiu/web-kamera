'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from '@/lib/auth-client';
import { KumaLogo } from '@/components/KumaLogo';

interface AdminUserProps {
  name: string;
  email: string;
  twoFactorEnabled: boolean;
}

interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  ownerId: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  eventDate: string | null;
  eventCategory: string;
  packageTier: string;
  maxGuests: number;
  shotsPerGuest: number;
  isPaid: boolean;
  paidAmount: number;
  revealMode: string;
  guestGalleryMode: string;
  frameTheme: string;
  expiresAt: string;
  createdAt: string;
  activeGuests: number;
  totalPhotos: number;
}

interface AdminPayment {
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

interface AdminClient {
  id: string;
  name: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  role: string;
  twoFactorEnabled: boolean;
  createdAt: string;
}

interface AdminPackage {
  id: string;
  name: string;
  maxGuests: number;
  guestLabel: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
}

interface AdminPromo {
  id: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minGuests: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
  usageCount: number;
}

interface ActivityLogItem {
  id: string;
  actorEmail: string;
  action: string;
  ipAddress: string;
  createdAt: string;
}

function toLocalDateTimeInput(isoOrDate?: string | null): string {
  const d = isoOrDate && !Number.isNaN(Date.parse(isoOrDate)) ? new Date(isoOrDate) : new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

type AdminTab = 'overview' | 'events' | 'clients' | 'pricing_promos' | 'payments' | 'logs';

export function AdminDashboardClient({ adminUser }: { adminUser: AdminUserProps }) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [clients, setClients] = useState<AdminClient[]>([]);
  const [packages, setPackages] = useState<AdminPackage[]>([]);
  const [promos, setPromos] = useState<AdminPromo[]>([]);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);

  // Event View Mode: List vs Calendar
  const [eventViewMode, setEventViewMode] = useState<'list' | 'calendar'>('list');
  const [eventSearch, setEventSearch] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Modal Action Event Lengkap (Nama, Link/Slug, Jumlah Tamu, Durasi Galeri 1/3 Bulan)
  const [actionEvent, setActionEvent] = useState<AdminEvent | null>(null);
  const [actTitle, setActTitle] = useState('');
  const [actSlug, setActSlug] = useState('');
  const [actMaxGuests, setActMaxGuests] = useState('50');
  const [actExpiresAt, setActExpiresAt] = useState('');

  // Modal Edit User (Email & Nomor HP)
  const [editingClient, setEditingClient] = useState<AdminClient | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState('host');

  // Form Harga Paket
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { price: string; originalPrice: string; discountBadge: string }>
  >({});

  // Form Buat Promo Berdurasi
  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent');
  const [promoValue, setPromoValue] = useState('20');
  const [promoMinGuests, setPromoMinGuests] = useState('25');
  const [promoStartsAt, setPromoStartsAt] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [promoExpiresAt, setPromoExpiresAt] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });

  const notify = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Gagal memuat data Founder HQ.');
        return;
      }
      setEvents(data.events || []);
      setPayments(data.payments || []);
      setClients(data.clients || []);
      setPackages(data.packages || []);
      setPromos(data.promos || []);
      setActivities(data.activities || []);

      const drafts: Record<
        string,
        { price: string; originalPrice: string; discountBadge: string }
      > = {};
      for (const p of data.packages || []) {
        drafts[p.id] = {
          price: String(p.price ?? 0),
          originalPrice: p.originalPrice ? String(p.originalPrice) : '',
          discountBadge: p.discountBadge || '',
        };
      }
      setPriceDrafts(drafts);
    } catch {
      notify('err', 'Koneksi terputus saat memuat dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Statistik & Grafik Penjualan 14 Hari Terakhir
  const stats = useMemo(() => {
    const paidPayments = payments.filter((p) => p.status === 'paid');
    const totalRevenue = paidPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalPhotos = events.reduce((acc, e) => acc + e.totalPhotos, 0);
    const paidEventsCount = events.filter((e) => e.isPaid).length;

    // Grafik 14 hari terakhir
    const days: { dateKey: string; label: string; revenue: number; count: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      days.push({ dateKey: key, label, revenue: 0, count: 0 });
    }

    for (const p of paidPayments) {
      const rawDate = p.paidAt || p.createdAt;
      if (!rawDate) continue;
      const key = new Date(rawDate).toISOString().slice(0, 10);
      const bucket = days.find((d) => d.dateKey === key);
      if (bucket) {
        bucket.revenue += p.amount;
        bucket.count += 1;
      }
    }

    const maxDailyRevenue = Math.max(1, ...days.map((d) => d.revenue));

    // Acara yang akan datang (hari ini ke depan)
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const upcomingEvents = events
      .filter((ev) => ev.eventDate && new Date(ev.eventDate) >= todayStart)
      .sort(
        (a, b) =>
          new Date(a.eventDate || 0).getTime() - new Date(b.eventDate || 0).getTime()
      )
      .slice(0, 6);

    return {
      totalRevenue,
      totalPhotos,
      paidEventsCount,
      days,
      maxDailyRevenue,
      upcomingEvents,
    };
  }, [events, payments]);

  // Filter Event
  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.slug.toLowerCase().includes(q) ||
        ev.ownerEmail.toLowerCase().includes(q) ||
        ev.ownerName.toLowerCase().includes(q)
    );
  }, [events, eventSearch]);

  // Grid Kalender Bulanan
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { day: number | null; dateStr: string; items: AdminEvent[] }[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, dateStr: '', items: [] });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const matched = events.filter((ev) => ev.eventDate && ev.eventDate.startsWith(dateStr));
      cells.push({ day: d, dateStr, items: matched });
    }
    return cells;
  }, [calendarMonth, events]);

  // Handler Simpan Perubahan Email & Nomor HP User
  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'update_user',
          userId: editingClient.id,
          name: editUserName,
          email: editUserEmail,
          phone: editUserPhone,
          role: editUserRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Gagal memperbarui data user.');
        return;
      }
      notify('ok', 'Email & kontak user berhasil diperbarui.');
      setEditingClient(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  // Handler Simpan Perubahan Harga Paket
  const handleSavePackagePrice = async (pkgId: string) => {
    const draft = priceDrafts[pkgId];
    if (!draft) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'update_package_price',
          packageId: pkgId,
          price: Number(draft.price || 0),
          originalPrice: draft.originalPrice ? Number(draft.originalPrice) : null,
          discountBadge: draft.discountBadge,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Gagal menyimpan harga paket.');
        return;
      }
      notify('ok', `Harga paket ${pkgId} berhasil diperbarui!`);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  // Handler Buat Promo Berdurasi Waktu
  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'create_promo',
          code: promoCode,
          title: promoTitle,
          discountType: promoType,
          discountValue: Number(promoValue),
          minGuests: Number(promoMinGuests),
          startsAt: new Date(promoStartsAt).toISOString(),
          expiresAt: new Date(promoExpiresAt).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Gagal membuat kode promo.');
        return;
      }
      notify('ok', `Kode promo ${promoCode.toUpperCase()} aktif!`);
      setPromoCode('');
      setPromoTitle('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePromo = async (promo: AdminPromo) => {
    setSaving(true);
    try {
      await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'toggle_promo',
          promoId: promo.id,
          isActive: !promo.isActive,
        }),
      });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePromo = async (promoId: string) => {
    if (!confirm('Hapus kode promo ini permanen?')) return;
    setSaving(true);
    try {
      await fetch(`/api/admin/overview?promoId=${encodeURIComponent(promoId)}`, {
        method: 'DELETE',
      });
      notify('ok', 'Promo dihapus.');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  // Simpan Pengaturan Lengkap Event dari Modal Action
  const handleSaveEventAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionEvent) return;
    setSaving(true);
    try {
      const parsedGuests = Math.max(1, Math.floor(Number(actMaxGuests) || 5));
      const matchedPkg =
        packages.find((p) => p.maxGuests === parsedGuests)?.id ||
        (parsedGuests >= 999999 ? 'unlimited' : `custom_${parsedGuests}`);

      const payload: Record<string, unknown> = {
        actionType: 'update_event',
        eventId: actionEvent.id,
        title: actTitle.trim(),
        slug: actSlug.trim(),
        maxGuests: parsedGuests,
        packageTier: matchedPkg,
        isPaid: parsedGuests > 5 ? true : actionEvent.isPaid,
      };

      if (actExpiresAt && !Number.isNaN(Date.parse(actExpiresAt))) {
        payload.expiresAt = new Date(actExpiresAt).toISOString();
      }

      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Gagal menyimpan pengaturan acara.');
        return;
      }

      notify('ok', `Pengaturan acara "${actTitle}" berhasil diperbarui!`);
      setActionEvent(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (ev: AdminEvent) => {
    if (
      !confirm(
        `Hapus permanen acara "${ev.title}" beserta seluruh ${ev.totalPhotos} foto di R2?`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/overview?eventId=${encodeURIComponent(ev.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        notify('ok', `Acara "${ev.title}" beserta file R2 berhasil dihapus.`);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  // Ekspor Laporan CSV
  const handleExportCsv = () => {
    const rows = [
      ['Order ID', 'Acara', 'Email Host', 'Paket', 'Nominal (Rp)', 'Status', 'Tanggal'],
      ...payments.map((p) => [
        p.orderId,
        `"${p.eventTitle.replace(/"/g, '""')}"`,
        p.ownerEmail,
        p.packageTier,
        String(p.amount),
        p.status,
        p.paidAt || p.createdAt,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-penjualan-kuma-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#1C1B19]">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3.5 rounded-2xl text-xs font-bold shadow-xl border ${
            toast.type === 'ok'
              ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E]'
              : 'bg-red-900 text-white border-red-700'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Top Bar Founder HQ */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-xl border-b border-[#E6DDD2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/">
              <KumaLogo className="h-7 w-auto" />
            </Link>
            <span className="font-mono text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#AD5D4E] text-white font-bold">
              FOUNDER HQ
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline font-mono text-xs text-[#57534E]">
              {adminUser.email}
            </span>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 rounded-full bg-white border border-[#E6DDD2] hover:border-[#AD5D4E] text-xs font-bold transition cursor-pointer"
            >
              {loading ? 'Memuat...' : '↻ Refresh'}
            </button>
            <Link
              href="/dashboard?asOwner=1"
              className="px-4 py-2 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-xs font-bold"
            >
              Mode Host
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="px-4 py-2 rounded-full bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              {loggingOut ? 'Keluar...' : 'Keluar'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex gap-2 overflow-x-auto pb-3 pt-1">
          {[
            { id: 'overview', label: 'Overview & Grafik' },
            { id: 'events', label: `Acara (${events.length})` },
            { id: 'clients', label: `User & Kontak (${clients.length})` },
            { id: 'pricing_promos', label: 'Harga & Promo' },
            { id: 'payments', label: `Transaksi (${payments.length})` },
            { id: 'logs', label: 'Audit Log' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as AdminTab)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#AD5D4E] text-white shadow-xs'
                  : 'bg-white/80 text-[#57534E] border border-[#E6DDD2] hover:text-[#1C1B19]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* ================= TAB 1: OVERVIEW & GRAFIK PENJUALAN ================= */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'TOTAL OMZET LUNAS',
                  value: `Rp ${stats.totalRevenue.toLocaleString('id-ID')}`,
                  sub: `${payments.filter((p) => p.status === 'paid').length} transaksi sukses`,
                },
                {
                  label: 'ACARA BERBAYAR / TOTAL',
                  value: `${stats.paidEventsCount} / ${events.length}`,
                  sub: `${stats.upcomingEvents.length} acara akan datang`,
                },
                {
                  label: 'TOTAL FOTO GALERI KUMA',
                  value: stats.totalPhotos.toLocaleString('id-ID'),
                  sub: 'Tersimpan aman di R2',
                },
                {
                  label: 'AKUN HOST TERDAFTAR',
                  value: clients.length.toLocaleString('id-ID'),
                  sub: `${promos.filter((p) => p.isActive).length} promo aktif`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-5 sm:p-6 space-y-1.5"
                >
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#78716C] font-bold">
                    {kpi.label}
                  </p>
                  <p className="font-serif text-2xl sm:text-3xl font-bold text-[#1C1B19]">
                    {kpi.value}
                  </p>
                  <p className="font-mono text-[10px] text-[#AD5D4E] font-semibold">
                    {kpi.sub}
                  </p>
                </div>
              ))}
            </div>

            {/* Grafik Penjualan 14 Hari Terakhir + Acara Akan Datang */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Grafik Penjualan */}
              <div className="lg:col-span-2 rounded-3xl bg-white/85 border border-[#E6DDD2] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                      TREN OMZET HARIAN
                    </span>
                    <h2 className="font-serif text-2xl text-[#1C1B19]">
                      Grafik Penjualan 14 Hari Terakhir
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-4 py-2 rounded-full bg-[#FAF7F2] border border-[#E6DDD2] hover:border-[#AD5D4E] text-xs font-bold cursor-pointer"
                  >
                    ↓ Ekspor CSV
                  </button>
                </div>

                {/* Bar Chart */}
                <div className="h-56 pt-6 flex items-end gap-2 sm:gap-3 border-b border-[#EDE6DC] pb-2">
                  {stats.days.map((d) => {
                    const heightPct =
                      d.revenue === 0
                        ? 4
                        : Math.max(12, Math.round((d.revenue / stats.maxDailyRevenue) * 100));
                    return (
                      <div
                        key={d.dateKey}
                        className="flex-1 flex flex-col items-center gap-2 group relative h-full justify-end"
                      >
                        <div className="opacity-0 group-hover:opacity-100 transition pointer-events-none absolute -top-2 bg-[#1C1B19] text-[#F7F4EF] font-mono text-[9px] px-2 py-1 rounded-lg whitespace-nowrap z-10 shadow-md">
                          Rp {d.revenue.toLocaleString('id-ID')} ({d.count}x)
                        </div>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-xl transition-all duration-500 ${
                            d.revenue > 0
                              ? 'bg-[#AD5D4E] group-hover:bg-[#964D3F]'
                              : 'bg-[#EDE6DC]'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between font-mono text-[9px] text-[#78716C]">
                  {stats.days.map((d, idx) => (
                    <span key={d.dateKey} className={idx % 2 === 1 ? 'hidden sm:inline' : ''}>
                      {d.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Acara yang Akan Datang (Upcoming Events) */}
              <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                      JADWAL TERDEKAT
                    </span>
                    <h2 className="font-serif text-2xl text-[#1C1B19]">
                      Acara Akan Datang
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('events');
                      setEventViewMode('calendar');
                    }}
                    className="font-mono text-[11px] font-bold text-[#AD5D4E] hover:underline cursor-pointer"
                  >
                    Kalender →
                  </button>
                </div>

                {stats.upcomingEvents.length === 0 ? (
                  <p className="text-xs text-[#78716C] py-8 text-center">
                    Belum ada jadwal acara mendatang yang tercatat tanggalnya.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stats.upcomingEvents.map((ev) => {
                      const diffDays = Math.ceil(
                        (new Date(ev.eventDate || '').getTime() - Date.now()) /
                          (1000 * 60 * 60 * 24)
                      );
                      return (
                        <div
                          key={ev.id}
                          className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs sm:text-sm truncate">{ev.title}</p>
                            <p className="font-mono text-[10px] text-[#78716C]">
                              {ev.eventDate
                                ? new Date(ev.eventDate).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : '-'}{' '}
                              · {ev.maxGuests >= 999999 ? 'Unlimited' : `${ev.maxGuests} Tamu`}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[#AD5D4E]/15 text-[#AD5D4E] font-mono text-[10px] font-bold shrink-0">
                            {diffDays <= 0 ? 'Hari Ini' : `H-${diffDays}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: ACARA (MODE DAFTAR & MODE KALENDER) ================= */}
        {activeTab === 'events' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl text-[#1C1B19]">Manajemen Acara Klien</h2>
                <p className="text-xs text-[#57534E]">
                  Pantau seluruh ruang acara dalam mode daftar tabel maupun kalender bulanan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {eventViewMode === 'list' && (
                  <input
                    type="search"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    placeholder="Cari nama acara / email..."
                    className="px-4 py-2 rounded-full bg-white border border-[#E6DDD2] text-xs outline-none focus:border-[#AD5D4E]"
                  />
                )}

                {/* Switcher Mode Daftar vs Mode Kalender */}
                <div className="inline-flex rounded-full bg-white border border-[#E6DDD2] p-1">
                  <button
                    type="button"
                    onClick={() => setEventViewMode('list')}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      eventViewMode === 'list'
                        ? 'bg-[#1C1B19] text-[#F7F4EF]'
                        : 'text-[#57534E]'
                    }`}
                  >
                    ☰ Mode Daftar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventViewMode('calendar')}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      eventViewMode === 'calendar'
                        ? 'bg-[#1C1B19] text-[#F7F4EF]'
                        : 'text-[#57534E]'
                    }`}
                  >
                    📅 Mode Kalender
                  </button>
                </div>
              </div>
            </div>

            {eventViewMode === 'list' ? (
              <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF7F2] border-b border-[#E6DDD2] font-mono text-[10px] uppercase text-[#78716C]">
                      <tr>
                        <th className="p-4">Acara &amp; Slug</th>
                        <th className="p-4">Host &amp; Kontak</th>
                        <th className="p-4">Tanggal Acara</th>
                        <th className="p-4">Paket &amp; Foto</th>
                        <th className="p-4 text-right">Aksi Owner</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE6DC]">
                      {filteredEvents.map((ev) => (
                        <tr key={ev.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="p-4">
                            <p className="font-bold text-sm text-[#1C1B19]">{ev.title}</p>
                            <Link
                              href={`/e/${ev.slug}`}
                              target="_blank"
                              className="font-mono text-[11px] text-[#AD5D4E] hover:underline"
                            >
                              /e/{ev.slug} ↗
                            </Link>
                          </td>
                          <td className="p-4">
                            <p className="font-semibold">{ev.ownerName}</p>
                            <p className="font-mono text-[11px] text-[#57534E]">{ev.ownerEmail}</p>
                            {ev.ownerPhone && (
                              <p className="font-mono text-[10px] text-emerald-700">
                                WA: {ev.ownerPhone}
                              </p>
                            )}
                          </td>
                          <td className="p-4 font-mono text-[11px]">
                            {ev.eventDate
                              ? new Date(ev.eventDate).toLocaleDateString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Belum diatur'}
                          </td>
                          <td className="p-4">
                            <span
                              className={`inline-block font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                ev.isPaid
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {ev.packageTier} ({ev.activeGuests}/
                              {ev.maxGuests >= 999999 ? '∞' : ev.maxGuests})
                            </span>
                            <p className="font-mono text-[10px] text-[#78716C] mt-1">
                              {ev.totalPhotos} foto · exp{' '}
                              {new Date(ev.expiresAt).toLocaleDateString('id-ID')}
                            </p>
                          </td>
                          <td className="p-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <Link
                                href={`/dashboard?event=${ev.slug}&asOwner=1`}
                                className="px-3.5 py-1.5 rounded-full bg-[#1C1B19] hover:bg-[#33302C] text-[#F7F4EF] font-mono text-[10px] font-bold transition"
                              >
                                Buka Event ↗
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setActionEvent(ev);
                                  setActTitle(ev.title);
                                  setActSlug(ev.slug);
                                  setActMaxGuests(String(ev.maxGuests));
                                  setActExpiresAt(toLocalDateTimeInput(ev.expiresAt));
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white font-mono text-[10px] font-bold transition cursor-pointer"
                              >
                                Action
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* MODE KALENDER BULANAN */
              <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                      )
                    }
                    className="px-4 py-2 rounded-full bg-[#FAF7F2] border border-[#E6DDD2] text-xs font-bold cursor-pointer"
                  >
                    ← Bulan Lalu
                  </button>
                  <h3 className="font-serif text-xl sm:text-2xl font-bold">
                    {calendarMonth.toLocaleDateString('id-ID', {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                      )
                    }
                    className="px-4 py-2 rounded-full bg-[#FAF7F2] border border-[#E6DDD2] text-xs font-bold cursor-pointer"
                  >
                    Bulan Depan →
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-2 text-center font-mono text-[10px] font-bold text-[#78716C]">
                  {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((dayName) => (
                    <div key={dayName} className="py-1">
                      {dayName}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {calendarDays.map((cell, idx) => (
                    <div
                      key={idx}
                      className={`min-h-[88px] sm:min-h-[110px] rounded-2xl p-2 border ${
                        cell.day
                          ? 'bg-[#FAF7F2]/80 border-[#E6DDD2]'
                          : 'bg-transparent border-transparent'
                      }`}
                    >
                      {cell.day && (
                        <>
                          <span className="font-mono text-xs font-bold text-[#57534E]">
                            {cell.day}
                          </span>
                          <div className="mt-1 space-y-1">
                            {cell.items.map((ev) => (
                              <Link
                                key={ev.id}
                                href={`/e/${ev.slug}`}
                                target="_blank"
                                className={`block px-2 py-1 rounded-lg text-[10px] font-bold truncate ${
                                  ev.isPaid
                                    ? 'bg-[#AD5D4E] text-white'
                                    : 'bg-[#1C1B19]/10 text-[#1C1B19]'
                                }`}
                                title={`${ev.title} (${ev.ownerEmail})`}
                              >
                                {ev.title}
                              </Link>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

            {/* MODAL ACTION EVENT LENGKAP */}
            {actionEvent && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                <form
                  onSubmit={handleSaveEventAction}
                  className="w-full max-w-lg rounded-3xl bg-[#F7F4EF] border border-[#E6DDD2] p-6 sm:p-7 space-y-5 shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                        PENGATURAN ACARA OWNER
                      </span>
                      <h3 className="font-serif text-2xl font-bold text-[#1C1B19]">
                        Kelola Detail &amp; Kuota Acara
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActionEvent(null)}
                      className="w-8 h-8 rounded-full bg-white border border-[#E6DDD2] text-xs font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-4 text-xs">
                    {/* 1. Nama Acara */}
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Nama Acara
                      </label>
                      <input
                        type="text"
                        required
                        value={actTitle}
                        onChange={(e) => setActTitle(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2] font-semibold"
                      />
                    </div>

                    {/* 2. Link / Slug Acara */}
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Link Acara (Slug)
                      </label>
                      <div className="mt-1 flex items-center rounded-xl bg-white border border-[#E6DDD2] overflow-hidden">
                        <span className="px-3 py-2.5 bg-[#FAF7F2] border-r border-[#E6DDD2] font-mono text-[11px] text-[#78716C]">
                          kuma.id/e/
                        </span>
                        <input
                          type="text"
                          required
                          value={actSlug}
                          onChange={(e) =>
                            setActSlug(
                              e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
                            )
                          }
                          className="flex-1 px-3 py-2.5 font-mono text-xs outline-none"
                        />
                      </div>
                    </div>

                    {/* 3. Jumlah Tamu */}
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Jumlah Maksimal Tamu
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 mb-2">
                        {[
                          { label: '5 (Trial)', val: '5' },
                          { label: '10 Tamu', val: '10' },
                          { label: '25 Tamu', val: '25' },
                          { label: '50 Tamu', val: '50' },
                          { label: '100 Tamu', val: '100' },
                          { label: '200 Tamu', val: '200' },
                          { label: 'Unlimited', val: '999999' },
                        ].map((preset) => (
                          <button
                            key={preset.val}
                            type="button"
                            onClick={() => setActMaxGuests(preset.val)}
                            className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold border transition cursor-pointer ${
                              actMaxGuests === preset.val
                                ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                                : 'bg-white text-[#57534E] border-[#E6DDD2]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        required
                        min={1}
                        value={actMaxGuests}
                        onChange={(e) => setActMaxGuests(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2] font-mono"
                      />
                    </div>

                    {/* 4. Durasi & Tanggal Berakhir Galeri Kuma */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                          Batas Aktif Galeri Kuma
                        </label>
                        <span className="font-mono text-[10px] text-[#AD5D4E] font-semibold">
                          {actionEvent.eventDate
                            ? `Hari-H: ${new Date(actionEvent.eventDate).toLocaleDateString('id-ID')}`
                            : 'Hari-H: Hari Ini'}
                        </span>
                      </div>

                      {/* Preset 1 Bulan / 3 Bulan dari Hari-H */}
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { months: 1, label: 'Paket 1 Bulan dari Hari-H' },
                          { months: 3, label: 'Paket 3 Bulan dari Hari-H' },
                        ].map((preset) => {
                          const baseDate = actionEvent.eventDate
                            ? new Date(actionEvent.eventDate)
                            : new Date();
                          const targetDate = new Date(baseDate);
                          targetDate.setMonth(targetDate.getMonth() + preset.months);
                          targetDate.setHours(23, 59, 0, 0);
                          const targetStr = toLocalDateTimeInput(targetDate.toISOString());
                          const isSelected = actExpiresAt.slice(0, 10) === targetStr.slice(0, 10);

                          return (
                            <button
                              key={preset.months}
                              type="button"
                              onClick={() => setActExpiresAt(targetStr)}
                              className={`py-2 px-3 rounded-xl font-mono text-[10px] font-bold border transition cursor-pointer ${
                                isSelected
                                  ? 'bg-[#AD5D4E] text-white border-[#AD5D4E]'
                                  : 'bg-white text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Input Tanggal & Jam Langsung (bisa diklik & dimundurkan/dimajukan bebas) */}
                      <input
                        type="datetime-local"
                        required
                        value={actExpiresAt}
                        onChange={(e) => setActExpiresAt(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2] focus:border-[#AD5D4E] font-mono text-xs outline-none cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Footer Modal: Hapus Permanen di kiri, Batal & Simpan di kanan */}
                  <div className="pt-3 border-t border-[#E6DDD2] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        const target = actionEvent;
                        setActionEvent(null);
                        await handleDeleteEvent(target);
                      }}
                      className="px-3.5 py-2 rounded-full bg-red-50 text-red-700 hover:bg-red-600 hover:text-white font-mono text-[10px] font-bold transition cursor-pointer"
                    >
                      Hapus Acara &amp; R2
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActionEvent(null)}
                        className="px-4 py-2 rounded-full border border-[#E6DDD2] text-xs font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2 rounded-full bg-[#1C1B19] hover:bg-[#AD5D4E] text-white text-xs font-bold transition cursor-pointer"
                      >
                        {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

        {/* ================= TAB 3: USER & KONTAK (EDIT EMAIL / NOMOR HP) ================= */}
        {activeTab === 'clients' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-serif text-3xl text-[#1C1B19]">
                Manajemen User, Email &amp; Nomor Telepon
              </h2>
              <p className="text-xs text-[#57534E]">
                Bantu pelanggan mengganti alamat email login atau menambahkan nomor WhatsApp untuk koordinasi hari-H.
              </p>
            </div>

            <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#E6DDD2] font-mono text-[10px] uppercase text-[#78716C]">
                    <tr>
                      <th className="p-4">Nama User</th>
                      <th className="p-4">Email Login</th>
                      <th className="p-4">No. HP / WhatsApp</th>
                      <th className="p-4">Role</th>
                      <th className="p-4 text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6DC]">
                    {clients.map((c) => {
                      const cleanWa = c.phone.replace(/[^0-9]/g, '').replace(/^0/, '62');
                      return (
                        <tr key={c.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="p-4 font-bold">{c.name}</td>
                          <td className="p-4 font-mono text-[11px]">{c.email}</td>
                          <td className="p-4 font-mono text-[11px]">
                            {c.phone ? (
                              <a
                                href={`https://wa.me/${cleanWa}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-emerald-700 font-bold hover:underline"
                              >
                                {c.phone} ↗
                              </a>
                            ) : (
                              <span className="text-[#9E978D]">Belum diisi</span>
                            )}
                          </td>
                          <td className="p-4">
                            <span className="font-mono text-[10px] uppercase px-2.5 py-0.5 rounded-full bg-[#1C1B19]/10 font-bold">
                              {c.role}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingClient(c);
                                setEditUserName(c.name);
                                setEditUserEmail(c.email);
                                setEditUserPhone(c.phone);
                                setEditUserRole(c.role);
                              }}
                              className="px-3.5 py-1.5 rounded-full bg-[#AD5D4E] text-white text-xs font-bold cursor-pointer"
                            >
                              Ubah Email / HP
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Edit User */}
            {editingClient && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                <form
                  onSubmit={handleSaveClient}
                  className="w-full max-w-md rounded-3xl bg-[#F7F4EF] border border-[#E6DDD2] p-6 space-y-4 shadow-2xl"
                >
                  <h3 className="font-serif text-2xl font-bold">
                    Edit Kontak &amp; Akun User
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        required
                        value={editUserName}
                        onChange={(e) => setEditUserName(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Alamat Email (Otomatis sinkron ke Event)
                      </label>
                      <input
                        type="email"
                        required
                        value={editUserEmail}
                        onChange={(e) => setEditUserEmail(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Nomor Telepon / WhatsApp
                      </label>
                      <input
                        type="tel"
                        placeholder="Contoh: 081234567890"
                        value={editUserPhone}
                        onChange={(e) => setEditUserPhone(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                        Role Akun
                      </label>
                      <select
                        value={editUserRole}
                        onChange={(e) => setEditUserRole(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD2]"
                      >
                        <option value="host">Host (Pelanggan)</option>
                        <option value="admin">Admin / Owner</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingClient(null)}
                      className="px-4 py-2 rounded-full border border-[#E6DDD2] text-xs font-bold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 rounded-full bg-[#AD5D4E] text-white text-xs font-bold cursor-pointer"
                    >
                      {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 4: HARGA PAKET & PROMO BERDURASI WAKTU ================= */}
        {activeTab === 'pricing_promos' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Kolom Kiri: Ubah Harga Paket */}
            <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-6 space-y-5">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                  KATALOG HARGA KUMA.
                </span>
                <h2 className="font-serif text-2xl text-[#1C1B19]">
                  Atur Harga Paket dari Dashboard
                </h2>
              </div>

              <div className="space-y-3">
                {packages
                  .filter((p) => p.id !== 'trial_5')
                  .map((pkg) => {
                    const draft = priceDrafts[pkg.id] || {
                      price: String(pkg.price),
                      originalPrice: '',
                      discountBadge: '',
                    };
                    return (
                      <div
                        key={pkg.id}
                        className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm">{pkg.name}</span>
                          <span className="font-mono text-[10px] text-[#78716C]">
                            ID: {pkg.id}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <label className="font-mono text-[9px] text-[#78716C] block">
                              HARGA JUAL (RP)
                            </label>
                            <input
                              type="number"
                              value={draft.price}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [pkg.id]: { ...draft, price: e.target.value },
                                }))
                              }
                              className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#E6DDD2] font-mono"
                            />
                          </div>
                          <div>
                            <label className="font-mono text-[9px] text-[#78716C] block">
                              HARGA CORET
                            </label>
                            <input
                              type="number"
                              placeholder="Opsional"
                              value={draft.originalPrice}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [pkg.id]: { ...draft, originalPrice: e.target.value },
                                }))
                              }
                              className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#E6DDD2] font-mono"
                            />
                          </div>
                          <div>
                            <label className="font-mono text-[9px] text-[#78716C] block">
                              BADGE DISKON
                            </label>
                            <input
                              type="text"
                              placeholder="Hemat 30%"
                              value={draft.discountBadge}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [pkg.id]: { ...draft, discountBadge: e.target.value },
                                }))
                              }
                              className="mt-1 w-full px-2.5 py-2 rounded-xl bg-white border border-[#E6DDD2]"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSavePackagePrice(pkg.id)}
                            className="px-4 py-1.5 rounded-full bg-[#1C1B19] hover:bg-[#AD5D4E] text-white text-xs font-bold transition cursor-pointer"
                          >
                            Simpan Harga
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Kolom Kanan: Promo Potongan Harga dengan Durasi Waktu */}
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePromo}
                className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-6 space-y-4"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                    CAMPAIGN &amp; VOUCHER
                  </span>
                  <h2 className="font-serif text-2xl text-[#1C1B19]">
                    Buat Promo dengan Durasi Waktu
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                      Kode Promo
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="NIKAH2026"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                      Nama Kampanye
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Promo Akhir Tahun"
                      value={promoTitle}
                      onChange={(e) => setPromoTitle(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2]"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                      Jenis Potongan
                    </label>
                    <select
                      value={promoType}
                      onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed')}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2]"
                    >
                      <option value="percent">Persentase (%)</option>
                      <option value="fixed">Nominal Rupiah (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                      Nilai Potongan ({promoType === 'percent' ? '%' : 'Rp'})
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={promoValue}
                      onChange={(e) => setPromoValue(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                      Mulai Berlaku
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={promoStartsAt}
                      onChange={(e) => setPromoStartsAt(e.target.value)}
                      className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                      Berakhir Pada
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={promoExpiresAt}
                      onChange={(e) => setPromoExpiresAt(e.target.value)}
                      className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-mono text-[10px] uppercase font-bold text-[#78716C]">
                    Minimal Kapasitas Tamu (0 = semua paket berbayar)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={promoMinGuests}
                    onChange={(e) => setPromoMinGuests(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] font-mono text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3.5 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs font-bold transition cursor-pointer"
                >
                  {saving ? 'Membuat Promo...' : '+ Aktifkan Kode Promo'}
                </button>
              </form>

              {/* Daftar Promo Aktif & Terjadwal */}
              <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-6 space-y-3">
                <h3 className="font-serif text-xl font-bold">Daftar Promo Tersimpan</h3>
                {promos.length === 0 ? (
                  <p className="text-xs text-[#78716C]">Belum ada kode promo yang dibuat.</p>
                ) : (
                  promos.map((pr) => {
                    const now = Date.now();
                    const isExpired = new Date(pr.expiresAt).getTime() < now;
                    return (
                      <div
                        key={pr.id}
                        className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[#1C1B19] text-[#F7F4EF]">
                              {pr.code}
                            </span>
                            <span className="font-bold text-xs">{pr.title}</span>
                          </div>
                          <p className="font-mono text-[11px] text-[#AD5D4E] font-bold mt-1">
                            Diskon{' '}
                            {pr.discountType === 'percent'
                              ? `${pr.discountValue}%`
                              : `Rp ${pr.discountValue.toLocaleString('id-ID')}`}
                          </p>
                          <p className="font-mono text-[10px] text-[#78716C]">
                            {new Date(pr.startsAt).toLocaleDateString('id-ID')} s/d{' '}
                            {new Date(pr.expiresAt).toLocaleDateString('id-ID')}{' '}
                            {isExpired ? '(Kedaluwarsa)' : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleTogglePromo(pr)}
                            className={`px-3 py-1.5 rounded-full font-mono text-[10px] font-bold cursor-pointer ${
                              pr.isActive && !isExpired
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-stone-200 text-stone-700'
                            }`}
                          >
                            {pr.isActive && !isExpired ? 'Aktif' : 'Nonaktif'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePromo(pr.id)}
                            className="px-2.5 py-1.5 rounded-full bg-red-50 text-red-700 font-mono text-[10px] font-bold cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: TRANSAKSI ================= */}
        {activeTab === 'payments' && (
          <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] overflow-hidden">
            <div className="p-5 flex items-center justify-between border-b border-[#E6DDD2]">
              <h2 className="font-serif text-2xl font-bold">Riwayat Transaksi Pembayaran</h2>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2 rounded-full bg-[#1C1B19] text-[#F7F4EF] text-xs font-bold cursor-pointer"
              >
                ↓ Unduh CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] border-b border-[#E6DDD2] font-mono text-[10px] uppercase text-[#78716C]">
                  <tr>
                    <th className="p-4">Order ID</th>
                    <th className="p-4">Acara &amp; Email</th>
                    <th className="p-4">Paket</th>
                    <th className="p-4">Nominal</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE6DC]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-4 font-mono text-[11px] font-bold">{p.orderId}</td>
                      <td className="p-4">
                        <p className="font-bold">{p.eventTitle}</p>
                        <p className="font-mono text-[10px] text-[#78716C]">{p.ownerEmail}</p>
                      </td>
                      <td className="p-4 font-mono">{p.packageTier}</td>
                      <td className="p-4 font-bold">
                        Rp {p.amount.toLocaleString('id-ID')}
                      </td>
                      <td className="p-4">
                        <span
                          className={`font-mono text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                            p.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 6: AUDIT LOG ================= */}
        {activeTab === 'logs' && (
          <div className="rounded-3xl bg-white/85 border border-[#E6DDD2] p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold">Log Aktivitas Owner</h2>
            <div className="space-y-2.5">
              {activities.length === 0 ? (
                <p className="text-xs text-[#78716C]">Belum ada riwayat aktivitas tercatat.</p>
              ) : (
                activities.map((act) => (
                  <div
                    key={act.id}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#1C1B19]">{act.action}</span>
                      <span className="font-mono text-[10px] text-[#AD5D4E] ml-2">
                        ({act.actorEmail})
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#78716C]">
                      {new Date(act.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}