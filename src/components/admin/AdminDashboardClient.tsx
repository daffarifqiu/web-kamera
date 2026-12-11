'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { KumaLogo } from '@/components/KumaLogo';
import { signOut, twoFactor } from '@/lib/auth-client';
import { KUMA_PACKAGES } from '@/lib/packages';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

type TabKey =
  | 'overview'
  | 'finances'
  | 'events'
  | 'analytics'
  | 'calendar'
  | 'clients'
  | 'activity'
  | 'security';

interface EventItem {
  id: string;
  slug: string;
  title: string;
  ownerId: string | null;
  ownerName: string;
  ownerEmail: string;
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

interface PaymentItem {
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

interface ClientItem {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  twoFactorEnabled: boolean;
  createdAt: string;
}

interface ActivityItem {
  id: string;
  actorEmail: string;
  action: string;
  ipAddress: string;
  createdAt: string;
}

interface SystemLogItem {
  id: string;
  level: string;
  source: string;
  message: string;
  createdAt: string;
}

interface Props {
  adminUser: {
    name: string;
    email: string;
    twoFactorEnabled: boolean;
  };
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatRupiah(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function formatDateID(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeID(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminDashboardClient({ adminUser }: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [events, setEvents] = useState<EventItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemLogItem[]>([]);

  // Filter Keuangan & Pencarian
  const nowDate = new Date();
  const [financeMonth, setFinanceMonth] = useState<string>('all');
  const [financeYear, setFinanceYear] = useState<string>(String(nowDate.getFullYear()));
  const [financeStatusFilter, setFinanceStatusFilter] = useState<string>('all');
  const [eventSearch, setEventSearch] = useState('');
  const [eventTierFilter, setEventTierFilter] = useState('all');
  const [clientSearch, setClientSearch] = useState('');

  // Modal Edit Event (Owner Superpower)
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTier, setEditTier] = useState('trial_5');
  const [editMaxGuests, setEditMaxGuests] = useState(5);
  const [editShots, setEditShots] = useState(24);
  const [editPaidAmount, setEditPaidAmount] = useState(0);
  const [editIsPaid, setEditIsPaid] = useState(false);
  const [editRevealMode, setEditRevealMode] = useState('live');
  const [editGalleryMode, setEditGalleryMode] = useState('own_only');
  const [editExpiresAt, setEditExpiresAt] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Modal Catat Transaksi Manual / Komplimen
  const [showManualTxModal, setShowManualTxModal] = useState(false);
  const [txEventId, setTxEventId] = useState('');
  const [txPackageTier, setTxPackageTier] = useState('starter_50');
  const [txMaxGuests, setTxMaxGuests] = useState(50);
  const [txAmount, setTxAmount] = useState(149000);
  const [txMethod, setTxMethod] = useState('Transfer Bank Manual');
  const [txNote, setTxNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  // State 2FA Owner
  const [is2FAEnabled, setIs2FAEnabled] = useState(adminUser.twoFactorEnabled);
  const [passwordFor2FA, setPasswordFor2FA] = useState('');
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verifyCode, setVerifyCode] = useState('');
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);
  const [loading2FA, setLoading2FA] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
    window.setTimeout(() => setBannerMsg(null), 4500);
  };

  const loadCommandCenterData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setEvents(data.events || []);
        setPayments(data.payments || []);
        setClients(data.clients || []);
        setActivities(data.activities || []);
        setSystemLogs(data.systemLogs || []);
        if ((data.events || []).length > 0 && !txEventId) {
          setTxEventId(data.events[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [txEventId]);

  useEffect(() => {
    void loadCommandCenterData();
  }, [loadCommandCenterData]);

  // Agregasi Metrik Keuangan & Analitik
  const metrics = useMemo(() => {
    const paidTx = payments.filter((p) => p.status === 'paid');
    const pendingTx = payments.filter((p) => p.status === 'pending');

    const totalRevenue = paidTx.reduce((s, p) => s + p.amount, 0);
    const pendingRevenue = pendingTx.reduce((s, p) => s + p.amount, 0);

    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const prevMonth = curMonth === 0 ? 11 : curMonth - 1;
    const prevYear = curMonth === 0 ? curYear - 1 : curYear;

    const thisMonthRev = paidTx
      .filter((p) => {
        const d = new Date(p.paidAt || p.createdAt);
        return d.getMonth() === curMonth && d.getFullYear() === curYear;
      })
      .reduce((s, p) => s + p.amount, 0);

    const lastMonthRev = paidTx
      .filter((p) => {
        const d = new Date(p.paidAt || p.createdAt);
        return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
      })
      .reduce((s, p) => s + p.amount, 0);

    const momGrowth =
      lastMonthRev > 0
        ? Math.round(((thisMonthRev - lastMonthRev) / lastMonthRev) * 100)
        : thisMonthRev > 0
        ? 100
        : 0;

    const nonComplimentaryPaid = paidTx.filter((p) => p.amount > 0);
    const aov =
      nonComplimentaryPaid.length > 0
        ? Math.round(
            nonComplimentaryPaid.reduce((s, p) => s + p.amount, 0) /
              nonComplimentaryPaid.length
          )
        : 0;

    const paidEventsCount = events.filter((e) => e.isPaid).length;
    const conversionRate =
      events.length > 0 ? Math.round((paidEventsCount / events.length) * 100) : 0;

    const activeEventsCount = events.filter((e) => new Date(e.expiresAt) > now).length;
    const totalPhotos = events.reduce((s, e) => s + e.totalPhotos, 0);
    const totalGuests = events.reduce((s, e) => s + e.activeGuests, 0);

    // Grafik Tren 6 Bulan Terakhir
    const monthlyTrend: { label: string; revenue: number; eventsCount: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const target = new Date(curYear, curMonth - i, 1);
      const m = target.getMonth();
      const y = target.getFullYear();
      const rev = paidTx
        .filter((p) => {
          const d = new Date(p.paidAt || p.createdAt);
          return d.getMonth() === m && d.getFullYear() === y;
        })
        .reduce((s, p) => s + p.amount, 0);

      const evCount = events.filter((e) => {
        const d = new Date(e.createdAt);
        return d.getMonth() === m && d.getFullYear() === y;
      }).length;

      monthlyTrend.push({
        label: `${MONTH_NAMES[m].slice(0, 3)} ${String(y).slice(2)}`,
        revenue: rev,
        eventsCount: evCount,
      });
    }

    // Breakdown Omzet per Paket
    const tierBreakdownMap = new Map<string, { tier: string; count: number; revenue: number }>();
    for (const p of paidTx) {
      const key = p.packageTier || 'lainnya';
      const cur = tierBreakdownMap.get(key) || { tier: key, count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += p.amount;
      tierBreakdownMap.set(key, cur);
    }
    const tierBreakdown = Array.from(tierBreakdownMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    return {
      totalRevenue,
      pendingRevenue,
      thisMonthRev,
      lastMonthRev,
      momGrowth,
      aov,
      paidEventsCount,
      conversionRate,
      activeEventsCount,
      totalPhotos,
      totalGuests,
      monthlyTrend,
      tierBreakdown,
    };
  }, [payments, events]);

  // Filter Transaksi Tab Finances
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const d = new Date(p.paidAt || p.createdAt);
      if (financeYear !== 'all' && String(d.getFullYear()) !== financeYear) {
        return false;
      }
      if (financeMonth !== 'all' && String(d.getMonth()) !== financeMonth) {
        return false;
      }
      if (financeStatusFilter !== 'all' && p.status !== financeStatusFilter) {
        return false;
      }
      return true;
    });
  }, [payments, financeYear, financeMonth, financeStatusFilter]);

  const filteredFinanceSummary = useMemo(() => {
    const paid = filteredPayments
      .filter((p) => p.status === 'paid')
      .reduce((s, p) => s + p.amount, 0);
    const pending = filteredPayments
      .filter((p) => p.status === 'pending')
      .reduce((s, p) => s + p.amount, 0);
    const compCount = filteredPayments.filter(
      (p) => p.status === 'paid' && p.amount === 0
    ).length;
    return { paid, pending, compCount, count: filteredPayments.length };
  }, [filteredPayments]);

  // Filter Event
  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (eventTierFilter === 'paid' && !ev.isPaid) return false;
      if (eventTierFilter === 'trial' && ev.isPaid) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.slug.toLowerCase().includes(q) ||
        ev.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [events, eventSearch, eventTierFilter]);

  // Filter Klien
  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  // Ekspor Laporan Keuangan ke CSV Excel Indonesia
  const handleExportFinanceCSV = () => {
    const header = [
      'Order ID',
      'Tanggal Transaksi',
      'Nama Acara',
      'Slug',
      'Email Klien',
      'Paket',
      'Nominal (IDR)',
      'Status',
      'Metode Pembayaran',
    ];

    const rows = filteredPayments.map((p) => [
      p.orderId,
      formatDateTimeID(p.paidAt || p.createdAt),
      `"${p.eventTitle.replace(/"/g, '""')}"`,
      p.eventSlug,
      p.ownerEmail,
      p.packageTier,
      String(p.amount),
      p.status.toUpperCase(),
      `"${p.paymentMethod.replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan-Keuangan-Kuma-${financeYear}-${financeMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('ok', 'Laporan keuangan .CSV berhasil diunduh (siap buka di Excel).');
  };

  // Buka Modal Edit Event
  const openEditEventModal = (ev: EventItem) => {
    setEditingEvent(ev);
    setEditTitle(ev.title);
    setEditDate(ev.eventDate ? ev.eventDate.slice(0, 10) : '');
    setEditTier(ev.packageTier);
    setEditMaxGuests(ev.maxGuests);
    setEditShots(ev.shotsPerGuest);
    setEditPaidAmount(ev.paidAmount);
    setEditIsPaid(ev.isPaid);
    setEditRevealMode(ev.revealMode);
    setEditGalleryMode(ev.guestGalleryMode);
    setEditExpiresAt(ev.expiresAt ? ev.expiresAt.slice(0, 10) : '');
  };

  const handleSaveEventSuperpower = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    setSavingEvent(true);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'update_event',
          eventId: editingEvent.id,
          title: editTitle,
          eventDate: editDate,
          packageTier: editTier,
          maxGuests: Number(editMaxGuests),
          shotsPerGuest: Number(editShots),
          paidAmount: Number(editPaidAmount),
          isPaid: editIsPaid,
          revealMode: editRevealMode,
          guestGalleryMode: editGalleryMode,
          expiresAt: editExpiresAt ? new Date(`${editExpiresAt}T23:59:59`).toISOString() : undefined,
        }),
      });
      if (res.ok) {
        setEditingEvent(null);
        await loadCommandCenterData();
        notify('ok', `Konfigurasi acara "${editTitle}" berhasil diperbarui.`);
      } else {
        notify('err', 'Gagal menyimpan perubahan acara.');
      }
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (ev: EventItem) => {
    const confirmed = window.confirm(
      `PERINGATAN PERMANEN:\nHapus acara "${ev.title}" (/${ev.slug}) beserta ${ev.totalPhotos} foto di Cloudflare R2?\n\nTindakan ini tidak dapat dibatalkan.`
    );
    if (!confirmed) return;

    const res = await fetch(`/api/admin/overview?eventId=${encodeURIComponent(ev.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadCommandCenterData();
      notify('ok', `Acara "${ev.title}" dan arsip R2 berhasil dihapus permanen.`);
    } else {
      notify('err', 'Gagal menghapus acara.');
    }
  };

  const handleCreateManualTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txEventId) return;
    setSavingTx(true);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: txEventId,
          packageTier: txPackageTier,
          maxGuests: Number(txMaxGuests),
          amount: Number(txAmount),
          paymentMethod: txMethod,
          note: txNote,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setShowManualTxModal(false);
        setTxNote('');
        await loadCommandCenterData();
        notify(
          'ok',
          `Transaksi ${data.orderId} berhasil dicatat & paket klien langsung diaktifkan.`
        );
      } else {
        notify('err', data.error || 'Gagal mencatat transaksi.');
      }
    } finally {
      setSavingTx(false);
    }
  };

  const handleOverridePaymentStatus = async (
    payment: PaymentItem,
    nextStatus: 'settlement' | 'failed'
  ) => {
    const label = nextStatus === 'settlement' ? 'Tandai LUNAS' : 'Batalkan';
    if (!window.confirm(`${label} invoice ${payment.orderId} (${formatRupiah(payment.amount)})?`)) {
      return;
    }

    const res = await fetch('/api/admin/overview', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'update_payment',
        paymentId: payment.id,
        status: nextStatus,
      }),
    });

    if (res.ok) {
      await loadCommandCenterData();
      notify('ok', `Status invoice ${payment.orderId} berhasil diperbarui.`);
    } else {
      notify('err', 'Gagal mengubah status invoice.');
    }
  };

  const handleToggleClientRole = async (client: ClientItem) => {
    const nextRole = client.role === 'admin' ? 'host' : 'admin';
    if (
      !window.confirm(
        `Ubah hak akses ${client.email} menjadi ${nextRole.toUpperCase()}?`
      )
    ) {
      return;
    }

    const res = await fetch('/api/admin/overview', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'update_user',
        userId: client.id,
        role: nextRole,
      }),
    });

    if (res.ok) {
      await loadCommandCenterData();
      notify('ok', `Role ${client.email} diubah menjadi ${nextRole}.`);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
    router.refresh();
  };

  const handleEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading2FA(true);
    setSecurityMsg(null);
    try {
      const res = await twoFactor.enable({ password: passwordFor2FA });
      if (res.error) {
        setSecurityMsg('Kata sandi tidak sesuai. Gagal membuat kunci 2FA.');
        setLoading2FA(false);
        return;
      }
      const payload = res.data as { totpURI?: string; backupCodes?: string[] } | undefined;
      if (payload?.totpURI) {
        setTotpUri(payload.totpURI);
        setBackupCodes(payload.backupCodes || []);
      }
    } catch {
      setSecurityMsg('Terjadi kesalahan saat mengaktifkan 2FA.');
    } finally {
      setLoading2FA(false);
    }
  };

  const handleConfirm2FASetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading2FA(true);
    setSecurityMsg(null);
    try {
      const res = await twoFactor.verifyTotp({ code: verifyCode });
      if (res.error) {
        setSecurityMsg('Kode 6 digit belum cocok. Periksa aplikasi Authenticator.');
        setLoading2FA(false);
        return;
      }
      setTotpUri(null);
      setIs2FAEnabled(true);
      setSecurityMsg('2FA aktif! Akun Founder HQ sekarang terlindungi lapisan ganda.');
    } finally {
      setLoading2FA(false);
    }
  };

  const navTabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'finances', label: 'Finances' },
    { key: 'events', label: `Events (${events.length})` },
    { key: 'analytics', label: 'Analytics' },
    { key: 'calendar', label: 'Calendar' },
    { key: 'clients', label: `Clients (${clients.length})` },
    { key: 'activity', label: 'Activity' },
    { key: 'security', label: 'Security & 2FA' },
  ];

  const maxTrendRev = Math.max(
    1,
    ...metrics.monthlyTrend.map((m) => m.revenue)
  );

  return (
    <div className={`${jakarta.className} min-h-svh bg-[#F7F4EF] text-[#1C1B19]`}>
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/95 backdrop-blur border-b border-[#E5DEC9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <KumaLogo className="h-7 w-auto" />
            </Link>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#1C1B19] text-[#F7F4EF]">
              Founder HQ
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowManualTxModal(true)}
              className="px-3.5 py-2 rounded-full text-xs font-semibold bg-[#B83A2D] text-[#F7F4EF] hover:bg-[#9E3125] transition cursor-pointer"
            >
              + Catat Transaksi / Komplimen
            </button>
            <Link
              href="/create"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-full text-xs font-semibold border border-[#D4CCB8] bg-white hover:bg-[#EFECE4] transition"
            >
              + Buat Event
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-2 rounded-full text-xs font-medium text-[#6B665E] hover:text-[#1C1B19] cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto">
          <nav className="flex items-center gap-1.5 pb-2.5">
            {navTabs.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#1C1B19] text-[#F7F4EF]'
                      : 'text-[#6B665E] hover:bg-[#EAE4D7] hover:text-[#1C1B19]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {bannerMsg && (
          <div
            className={`p-3.5 rounded-2xl text-xs sm:text-sm font-medium border ${
              bannerMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {bannerMsg.text}
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-sm text-[#6B665E]">
            Memuat data operasional & keuangan Founder HQ...
          </div>
        ) : (
          <>
            {/* ================= TAB 1: OVERVIEW ================= */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                      Halo, {adminUser.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#6B665E]">
                      Ringkasan performa bisnis, omzet masuk, dan kendali operasional kuma.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadCommandCenterData()}
                    className="self-start px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#DCD4C0] bg-white hover:bg-[#EFECE4] cursor-pointer"
                  >
                    Refresh Data
                  </button>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs font-medium text-[#6B665E]">Total Omzet Lunas</p>
                    <p className="text-2xl font-extrabold mt-1 text-[#1C1B19]">
                      {formatRupiah(metrics.totalRevenue)}
                    </p>
                    <p className="text-xs mt-2 text-emerald-700 font-semibold">
                      Bulan ini: {formatRupiah(metrics.thisMonthRev)} (
                      {metrics.momGrowth >= 0 ? `+${metrics.momGrowth}%` : `${metrics.momGrowth}%`}{' '}
                      MoM)
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs font-medium text-[#6B665E]">Konversi Trial → Paid</p>
                    <p className="text-2xl font-extrabold mt-1">{metrics.conversionRate}%</p>
                    <p className="text-xs mt-2 text-[#6B665E]">
                      {metrics.paidEventsCount} event berbayar dari {events.length} total event
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs font-medium text-[#6B665E]">Average Order Value</p>
                    <p className="text-2xl font-extrabold mt-1">{formatRupiah(metrics.aov)}</p>
                    <p className="text-xs mt-2 text-amber-700 font-medium">
                      Pending invoice: {formatRupiah(metrics.pendingRevenue)}
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs font-medium text-[#6B665E]">Volume Foto & Tamu</p>
                    <p className="text-2xl font-extrabold mt-1">
                      {metrics.totalPhotos.toLocaleString('id-ID')} foto
                    </p>
                    <p className="text-xs mt-2 text-[#6B665E]">
                      {metrics.totalGuests.toLocaleString('id-ID')} tamu aktif di{' '}
                      {metrics.activeEventsCount} ruang aktif
                    </p>
                  </div>
                </div>

                {/* Grafik Tren Omzet 6 Bulan & Breakdown Paket */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="lg:col-span-2 p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-sm font-bold">Tren Pendapatan 6 Bulan Terakhir</h2>
                        <p className="text-xs text-[#6B665E]">
                          Akumulasi pembayaran lunas (QRIS Midtrans & Transfer Manual)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('finances')}
                        className="text-xs font-semibold text-[#B83A2D] hover:underline cursor-pointer"
                      >
                        Buka Pembukuan →
                      </button>
                    </div>

                    <div className="grid grid-cols-6 gap-3 items-end h-44 pt-4">
                      {metrics.monthlyTrend.map((m) => {
                        const heightPct = Math.max(8, Math.round((m.revenue / maxTrendRev) * 100));
                        return (
                          <div key={m.label} className="flex flex-col items-center gap-2 h-full justify-end">
                            <span className="text-[10px] font-semibold text-[#6B665E] text-center">
                              {m.revenue > 0 ? `${Math.round(m.revenue / 1000)}rb` : 'Rp0'}
                            </span>
                            <div className="w-full max-w-[44px] bg-[#EFECE4] rounded-t-xl h-28 flex items-end overflow-hidden">
                              <div
                                style={{ height: `${heightPct}%` }}
                                className="w-full bg-[#B83A2D] rounded-t-xl transition-all"
                              />
                            </div>
                            <span className="text-[11px] font-bold text-[#1C1B19]">{m.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-4">
                    <div>
                      <h2 className="text-sm font-bold">Komposisi Omzet per Paket</h2>
                      <p className="text-xs text-[#6B665E]">Distribusi paket berbayar & promo</p>
                    </div>

                    {metrics.tierBreakdown.length === 0 ? (
                      <p className="text-xs text-[#6B665E] py-6">
                        Belum ada transaksi lunas yang tercatat.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {metrics.tierBreakdown.map((t) => {
                          const share =
                            metrics.totalRevenue > 0
                              ? Math.round((t.revenue / metrics.totalRevenue) * 100)
                              : 0;
                          return (
                            <div key={t.tier} className="space-y-1">
                              <div className="flex justify-between text-xs font-semibold">
                                <span className="uppercase">{t.tier} ({t.count}x)</span>
                                <span>{formatRupiah(t.revenue)}</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                                <div
                                  style={{ width: `${Math.max(6, share)}%` }}
                                  className="h-full bg-[#1C1B19] rounded-full"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 2: FINANCES ================= */}
            {activeTab === 'finances' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold">
                      Analitik Keuangan & Pemasukan Klien
                    </h2>
                    <p className="text-xs text-[#6B665E]">
                      Pantau seluruh transaksi QRIS Midtrans, transfer manual, promo/komplimen, dan ekspor laporan.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowManualTxModal(true)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#B83A2D] text-white hover:bg-[#9E3125] cursor-pointer"
                    >
                      + Input Manual / Komplimen
                    </button>
                    <button
                      type="button"
                      onClick={handleExportFinanceCSV}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1C1B19] text-white hover:opacity-90 cursor-pointer"
                    >
                      Ekspor CSV Excel
                    </button>
                  </div>
                </div>

                {/* Filter Periode */}
                <div className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex flex-wrap items-center gap-3">
                  <select
                    value={financeMonth}
                    onChange={(e) => setFinanceMonth(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#DCD4C0] text-xs font-semibold bg-[#F7F4EF]"
                  >
                    <option value="all">Semua Bulan</option>
                    {MONTH_NAMES.map((m, idx) => (
                      <option key={m} value={String(idx)}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <select
                    value={financeYear}
                    onChange={(e) => setFinanceYear(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#DCD4C0] text-xs font-semibold bg-[#F7F4EF]"
                  >
                    <option value="all">Semua Tahun</option>
                    {['2025', '2026', '2027', '2028', '2029'].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>

                  <select
                    value={financeStatusFilter}
                    onChange={(e) => setFinanceStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#DCD4C0] text-xs font-semibold bg-[#F7F4EF]"
                  >
                    <option value="all">Semua Status</option>
                    <option value="paid">Lunas (Paid)</option>
                    <option value="pending">Menunggu (Pending)</option>
                    <option value="failed">Gagal / Batal</option>
                  </select>

                  <div className="ml-auto flex flex-wrap items-center gap-4 text-xs">
                    <span>
                      Pemasukan Terfilter:{' '}
                      <strong className="text-emerald-700">
                        {formatRupiah(filteredFinanceSummary.paid)}
                      </strong>
                    </span>
                    <span>
                      Pending:{' '}
                      <strong className="text-amber-700">
                        {formatRupiah(filteredFinanceSummary.pending)}
                      </strong>
                    </span>
                    <span>
                      Komplimen: <strong>{filteredFinanceSummary.compCount}x</strong>
                    </span>
                  </div>
                </div>

                {/* Tabel Transaksi */}
                <div className="rounded-2xl bg-white border border-[#E5DEC9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5DEC9] bg-[#FAF7F2] text-[#6B665E]">
                        <th className="py-3 px-4 font-bold">Order ID & Waktu</th>
                        <th className="py-3 px-4 font-bold">Acara & Klien</th>
                        <th className="py-3 px-4 font-bold">Paket</th>
                        <th className="py-3 px-4 font-bold">Nominal</th>
                        <th className="py-3 px-4 font-bold">Metode</th>
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold text-right">Aksi Owner</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {filteredPayments.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-[#6B665E]">
                            Tidak ada transaksi pada filter periode ini.
                          </td>
                        </tr>
                      ) : (
                        filteredPayments.map((p) => (
                          <tr key={p.id} className="hover:bg-[#FAF7F2]">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#1C1B19]">{p.orderId}</div>
                              <div className="text-[11px] text-[#6B665E]">
                                {formatDateTimeID(p.paidAt || p.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold">{p.eventTitle}</div>
                              <div className="text-[11px] text-[#6B665E]">{p.ownerEmail}</div>
                            </td>
                            <td className="py-3 px-4 uppercase font-semibold">{p.packageTier}</td>
                            <td className="py-3 px-4 font-bold">
                              {p.amount === 0 ? 'Rp 0 (Komplimen)' : formatRupiah(p.amount)}
                            </td>
                            <td className="py-3 px-4 text-[#6B665E]">{p.paymentMethod}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  p.status === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : p.status === 'pending'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {p.status === 'paid'
                                  ? 'LUNAS'
                                  : p.status === 'pending'
                                  ? 'PENDING'
                                  : 'GAGAL'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right space-x-1.5">
                              {p.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleOverridePaymentStatus(p, 'settlement')
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
                                  >
                                    Tandai Lunas
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleOverridePaymentStatus(p, 'failed')}
                                    className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 font-semibold hover:bg-red-50 cursor-pointer"
                                  >
                                    Batalkan
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ================= TAB 3: EVENTS (OWNER SUPERPOWERS) ================= */}
            {activeTab === 'events' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold">
                      Manajemen Ruang Acara Klien (Owner Superpowers)
                    </h2>
                    <p className="text-xs text-[#6B665E]">
                      Ubah paket, tambah kapasitas pax, buka/kunci Kuma Vault, atau masuk langsung ke galeri klien.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={eventSearch}
                      onChange={(e) => setEventSearch(e.target.value)}
                      placeholder="Cari judul acara, slug, email..."
                      className="px-3.5 py-2 rounded-xl border border-[#DCD4C0] bg-white text-xs w-60"
                    />
                    <select
                      value={eventTierFilter}
                      onChange={(e) => setEventTierFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[#DCD4C0] bg-white text-xs font-semibold"
                    >
                      <option value="all">Semua Paket</option>
                      <option value="paid">Berbayar (Paid)</option>
                      <option value="trial">Trial Gratis</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#E5DEC9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5DEC9] bg-[#FAF7F2] text-[#6B665E]">
                        <th className="py-3 px-4 font-bold">Acara & Slug</th>
                        <th className="py-3 px-4 font-bold">Pemilik (Host)</th>
                        <th className="py-3 px-4 font-bold">Paket & Kuota</th>
                        <th className="py-3 px-4 font-bold">Foto & Vault</th>
                        <th className="py-3 px-4 font-bold">Masa Aktif</th>
                        <th className="py-3 px-4 font-bold text-right">Kontrol Penuh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {filteredEvents.map((ev) => {
                        const isExpired = new Date(ev.expiresAt) < new Date();
                        return (
                          <tr key={ev.id} className="hover:bg-[#FAF7F2]">
                            <td className="py-3 px-4">
                              <div className="font-bold text-sm text-[#1C1B19]">{ev.title}</div>
                              <div className="text-[11px] text-[#6B665E]">
                                /e/{ev.slug} • Tanggal: {formatDateID(ev.eventDate)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold">{ev.ownerName}</div>
                              <div className="text-[11px] text-[#6B665E]">{ev.ownerEmail}</div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  ev.isPaid
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {ev.packageTier}
                              </span>
                              <div className="text-[11px] text-[#6B665E] mt-1">
                                Tamu: <strong>{ev.activeGuests}</strong>/{ev.maxGuests} pax •{' '}
                                {ev.shotsPerGuest} ekspose
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold">{ev.totalPhotos} foto</div>
                              <div className="text-[11px] text-[#6B665E]">
                                Vault: <strong className="uppercase">{ev.revealMode}</strong>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`font-semibold ${
                                  isExpired ? 'text-red-600' : 'text-[#1C1B19]'
                                }`}
                              >
                                {formatDateID(ev.expiresAt)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                              <Link
                                href={`/dashboard/${ev.slug}`}
                                target="_blank"
                                className="inline-block px-2.5 py-1.5 rounded-lg border border-[#DCD4C0] bg-white font-semibold hover:bg-[#EFECE4]"
                              >
                                Buka Vault
                              </Link>
                              <Link
                                href={`/e/${ev.slug}`}
                                target="_blank"
                                className="inline-block px-2.5 py-1.5 rounded-lg border border-[#DCD4C0] bg-white font-semibold hover:bg-[#EFECE4]"
                              >
                                Kamera
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEditEventModal(ev)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#1C1B19] text-white font-semibold hover:opacity-90 cursor-pointer"
                              >
                                Edit Paket
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteEvent(ev)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 font-semibold hover:bg-red-100 cursor-pointer"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ================= TAB 4: ANALYTICS ================= */}
            {activeTab === 'analytics' && (
              <div className="space-y-5">
                <h2 className="text-lg sm:text-xl font-bold">Analitik Operasional & Pertumbuhan</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs text-[#6B665E]">Rata-rata Foto per Acara</p>
                    <p className="text-2xl font-extrabold mt-1">
                      {events.length > 0
                        ? Math.round(metrics.totalPhotos / events.length)
                        : 0}{' '}
                      foto
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs text-[#6B665E]">Rata-rata Tamu Hadir per Acara</p>
                    <p className="text-2xl font-extrabold mt-1">
                      {events.length > 0
                        ? Math.round(metrics.totalGuests / events.length)
                        : 0}{' '}
                      tamu
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                    <p className="text-xs text-[#6B665E]">Total Akun Host Terdaftar</p>
                    <p className="text-2xl font-extrabold mt-1">{clients.length} akun</p>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9]">
                  <h3 className="text-sm font-bold mb-3">
                    Utilisasi Kuota Tamu per Acara Aktif
                  </h3>
                  <div className="space-y-3">
                    {events.slice(0, 12).map((ev) => {
                      const pct = Math.min(
                        100,
                        Math.round((ev.activeGuests / Math.max(1, ev.maxGuests)) * 100)
                      );
                      return (
                        <div key={ev.id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold">
                              {ev.title} <span className="text-[#6B665E]">(/{ev.slug})</span>
                            </span>
                            <span>
                              {ev.activeGuests}/{ev.maxGuests} pax ({pct}%) • {ev.totalPhotos} foto
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                            <div
                              style={{ width: `${Math.max(4, pct)}%` }}
                              className="h-full bg-[#B83A2D] rounded-full"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 5: CALENDAR ================= */}
            {activeTab === 'calendar' && (
              <div className="space-y-4">
                <h2 className="text-lg sm:text-xl font-bold">Jadwal Acara Klien Mendatang</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[...events]
                    .filter((e) => Boolean(e.eventDate))
                    .sort((a, b) =>
                      String(a.eventDate).localeCompare(String(b.eventDate))
                    )
                    .map((ev) => (
                      <div
                        key={ev.id}
                        className="p-4 rounded-2xl bg-white border border-[#E5DEC9] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <span className="text-xs font-bold text-[#B83A2D]">
                            {formatDateID(ev.eventDate)}
                          </span>
                          <h3 className="text-base font-bold mt-1">{ev.title}</h3>
                          <p className="text-xs text-[#6B665E] mt-0.5">
                            Host: {ev.ownerEmail} • Paket {ev.packageTier.toUpperCase()}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#EFECE4] text-xs">
                          <span>
                            {ev.activeGuests}/{ev.maxGuests} pax
                          </span>
                          <Link
                            href={`/dashboard/${ev.slug}`}
                            target="_blank"
                            className="font-semibold text-[#1C1B19] hover:underline"
                          >
                            Buka Vault →
                          </Link>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* ================= TAB 6: CLIENTS ================= */}
            {activeTab === 'clients' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-lg sm:text-xl font-bold">
                    Database Akun Klien & Hak Akses
                  </h2>
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Cari nama atau email klien..."
                    className="px-3.5 py-2 rounded-xl border border-[#DCD4C0] bg-white text-xs w-64"
                  />
                </div>

                <div className="rounded-2xl bg-white border border-[#E5DEC9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5DEC9] bg-[#FAF7F2] text-[#6B665E]">
                        <th className="py-3 px-4 font-bold">Nama & Email</th>
                        <th className="py-3 px-4 font-bold">Verifikasi</th>
                        <th className="py-3 px-4 font-bold">2FA</th>
                        <th className="py-3 px-4 font-bold">Role</th>
                        <th className="py-3 px-4 font-bold">Terdaftar</th>
                        <th className="py-3 px-4 font-bold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {filteredClients.map((c) => (
                        <tr key={c.id} className="hover:bg-[#FAF7F2]">
                          <td className="py-3 px-4">
                            <div className="font-bold">{c.name}</div>
                            <div className="text-[11px] text-[#6B665E]">{c.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            {c.emailVerified ? (
                              <span className="text-emerald-700 font-semibold">Terverifikasi</span>
                            ) : (
                              <span className="text-amber-700 font-semibold">Belum</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {c.twoFactorEnabled ? 'Aktif' : 'Nonaktif'}
                          </td>
                          <td className="py-3 px-4 uppercase font-bold">{c.role}</td>
                          <td className="py-3 px-4 text-[#6B665E]">
                            {formatDateID(c.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {c.email.toLowerCase() !== adminUser.email.toLowerCase() && (
                              <button
                                type="button"
                                onClick={() => void handleToggleClientRole(c)}
                                className="px-2.5 py-1 rounded-lg border border-[#DCD4C0] bg-white font-semibold hover:bg-[#EFECE4] cursor-pointer"
                              >
                                Jadikan {c.role === 'admin' ? 'Host' : 'Admin'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ================= TAB 7: ACTIVITY ================= */}
            {activeTab === 'activity' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-3">
                  <h2 className="text-sm font-bold">Log Audit Aksi Owner</h2>
                  {activities.length === 0 ? (
                    <p className="text-xs text-[#6B665E]">Belum ada log aktivitas owner.</p>
                  ) : (
                    activities.map((a) => (
                      <div key={a.id} className="py-2 border-b border-[#EFECE4] text-xs">
                        <div className="font-semibold">{a.action}</div>
                        <div className="text-[11px] text-[#6B665E]">
                          {a.actorEmail} • {formatDateTimeID(a.createdAt)}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-3">
                  <h2 className="text-sm font-bold">System Logs (Webhook & Cron)</h2>
                  {systemLogs.length === 0 ? (
                    <p className="text-xs text-[#6B665E]">Belum ada catatan system log.</p>
                  ) : (
                    systemLogs.slice(0, 25).map((l) => (
                      <div key={l.id} className="py-2 border-b border-[#EFECE4] text-xs">
                        <div className="flex items-center gap-2">
                          <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-[#EFECE4]">
                            {l.source}
                          </span>
                          <span className="text-[11px] text-[#6B665E]">
                            {formatDateTimeID(l.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-[#1C1B19]">{l.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ================= TAB 8: SECURITY & 2FA ================= */}
            {activeTab === 'security' && (
              <div className="max-w-xl p-6 rounded-2xl bg-white border border-[#E5DEC9] space-y-4">
                <h2 className="text-lg font-bold">Keamanan Akun Founder HQ (2FA TOTP)</h2>
                <p className="text-xs text-[#6B665E]">
                  Status 2FA saat ini:{' '}
                  <strong className={is2FAEnabled ? 'text-emerald-700' : 'text-amber-700'}>
                    {is2FAEnabled ? 'AKTIF (Terlindungi)' : 'BELUM AKTIF'}
                  </strong>
                </p>

                {securityMsg && (
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DEC9] text-xs font-medium">
                    {securityMsg}
                  </div>
                )}

                {!is2FAEnabled && !totpUri && (
                  <form onSubmit={handleEnable2FA} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Masukkan Kata Sandi Akun Owner
                      </label>
                      <input
                        type="password"
                        required
                        value={passwordFor2FA}
                        onChange={(e) => setPasswordFor2FA(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD4C0] text-xs"
                        placeholder="Kata sandi akun kuma."
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading2FA}
                      className="px-4 py-2.5 rounded-xl bg-[#1C1B19] text-white text-xs font-semibold cursor-pointer"
                    >
                      {loading2FA ? 'Memproses...' : 'Aktifkan 2FA Authenticator'}
                    </button>
                  </form>
                )}

                {totpUri && (
                  <form onSubmit={handleConfirm2FASetup} className="space-y-3">
                    <p className="text-xs text-[#6B665E]">
                      Salin URI berikut ke aplikasi Google Authenticator / Authy, lalu masukkan kode 6 digitnya:
                    </p>
                    <input
                      type="text"
                      readOnly
                      value={totpUri}
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F4EF] border border-[#DCD4C0] text-[11px] font-mono"
                    />
                    {backupCodes.length > 0 && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                        <p className="font-bold mb-1">Simpan Backup Codes Ini:</p>
                        <p className="font-mono text-[11px]">{backupCodes.join(' • ')}</p>
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value)}
                      placeholder="Masukkan 6 digit kode OTP"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD4C0] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={loading2FA}
                      className="px-4 py-2.5 rounded-xl bg-[#B83A2D] text-white text-xs font-semibold cursor-pointer"
                    >
                      Verifikasi & Kunci 2FA
                    </button>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* ================= MODAL 1: EDIT EVENT SUPERPOWER ================= */}
      {editingEvent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEventSuperpower}
            className="w-full max-w-lg rounded-3xl bg-white p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Edit Superpower: /{editingEvent.slug}</h3>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="text-xs text-[#6B665E] hover:text-[#1C1B19] cursor-pointer"
              >
                Tutup ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Judul Acara</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Tanggal Acara</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Masa Aktif Hingga</label>
                <input
                  type="date"
                  value={editExpiresAt}
                  onChange={(e) => setEditExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Tier Paket</label>
                <select
                  value={editTier}
                  onChange={(e) => {
                    const tier = e.target.value;
                    setEditTier(tier);
                    const found = KUMA_PACKAGES.find((p) => p.id === tier);
                    if (found) {
                      setEditMaxGuests(found.maxGuests);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                >
                  <option value="trial_5">trial_5 (5 Tamu)</option>
                  {KUMA_PACKAGES.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} ({pkg.maxGuests} Tamu)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Batas Kapasitas Tamu (Pax)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editMaxGuests}
                  onChange={(e) => setEditMaxGuests(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Jatah Jepretan / Tamu</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editShots}
                  onChange={(e) => setEditShots(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Total Nominal Terbayar (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={editPaidAmount}
                  onChange={(e) => setEditPaidAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Status Kuma Vault</label>
                <select
                  value={editRevealMode}
                  onChange={(e) => setEditRevealMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                >
                  <option value="live">Live (Terbuka)</option>
                  <option value="locked">Locked (Dikunci)</option>
                  <option value="scheduled">Scheduled (Terjadwal)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Mode Galeri Tamu</label>
                <select
                  value={editGalleryMode}
                  onChange={(e) => setEditGalleryMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                >
                  <option value="own_only">Foto Sendiri (own_only)</option>
                  <option value="all_photos">Semua Foto (all_photos)</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  id="editIsPaidCheck"
                  type="checkbox"
                  checked={editIsPaid}
                  onChange={(e) => setEditIsPaid(e.target.checked)}
                />
                <label htmlFor="editIsPaidCheck" className="font-semibold">
                  Tandai sebagai Paket Berbayar / Aktif (is_paid = true)
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#EFECE4]">
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#DCD4C0] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEvent}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#B83A2D] text-white cursor-pointer"
              >
                {savingEvent ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL 2: CATAT TRANSAKSI MANUAL / KOMPLIMEN ================= */}
      {showManualTxModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManualTx}
            className="w-full max-w-md rounded-3xl bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Catat Transaksi Manual / Komplimen</h3>
              <button
                type="button"
                onClick={() => setShowManualTxModal(false)}
                className="text-xs text-[#6B665E] hover:text-[#1C1B19] cursor-pointer"
              >
                Tutup ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Pilih Acara Klien</label>
                <select
                  required
                  value={txEventId}
                  onChange={(e) => setTxEventId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} (/{ev.slug}) — {ev.ownerEmail}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Pilih Paket Aktivasi</label>
                <select
                  value={txPackageTier}
                  onChange={(e) => {
                    const id = e.target.value;
                    setTxPackageTier(id);
                    const pkg = KUMA_PACKAGES.find((p) => p.id === id);
                    if (pkg) {
                      setTxMaxGuests(pkg.maxGuests);
                      setTxAmount(pkg.price);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                >
                  {KUMA_PACKAGES.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} — {pkg.maxGuests} Pax ({formatRupiah(pkg.price)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kuota Tamu (Pax)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={txMaxGuests}
                    onChange={(e) => setTxMaxGuests(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nominal Diterima (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Metode / Jenis</label>
                <select
                  value={txMethod}
                  onChange={(e) => {
                    const m = e.target.value;
                    setTxMethod(m);
                    if (m === 'Promo / Komplimen Owner') {
                      setTxAmount(0);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                >
                  <option value="Transfer Bank Manual">Transfer Bank Manual</option>
                  <option value="QRIS Statis / Tunai">QRIS Statis / Tunai</option>
                  <option value="Promo / Komplimen Owner">Promo / Komplimen Owner (Rp 0)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Misal: BCA a.n. Budi / Vendor Partner"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCD4C0]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#EFECE4]">
              <button
                type="button"
                onClick={() => setShowManualTxModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#DCD4C0] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingTx}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#B83A2D] text-white cursor-pointer"
              >
                {savingTx ? 'Memproses...' : 'Simpan & Aktifkan Paket'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}