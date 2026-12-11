'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { KUMA_PACKAGES, PackageTierId } from '@/lib/packages';
import { useSession } from '@/lib/auth-client';
import { KumaGuestCheckout } from '@/components/create/KumaGuestCheckout';

const STEP_ORDER = [
  { key: 'category', path: '/create', label: 'Kategori' },
  { key: 'name', path: '/create/name', label: 'Nama & Akun' },
  { key: 'preset', path: '/create/preset', label: 'Preset Film' },
  { key: 'reveal', path: '/create/reveal', label: 'Waktu Reveal' },
  { key: 'card', path: '/create/card', label: 'Kartu Meja' },
  { key: 'frame', path: '/create/frame', label: 'Bingkai Foto' },
  { key: 'visibility', path: '/create/visibility', label: 'Visibilitas' },
  { key: 'likes', path: '/create/likes', label: 'Apresiasi' },
  { key: 'dates', path: '/create/dates', label: 'Tanggal' },
  { key: 'guests', path: '/create/guests', label: 'Jumlah Tamu' },
  { key: 'checkout', path: '/create/checkout', label: 'Checkout' },
] as const;

interface WizardState {
  eventCategory: string;
  title: string;
  slug: string;
  email: string;
  password: string;
  lockedPreset: string;
  revealMode: 'live' | 'locked' | 'scheduled';
  revealAt: string;
  tableCardLabel: string;
  tableCardMessage: string;
  tableCardTheme: 'cream' | 'terracotta';
  frameTheme: 'paper' | 'terracotta' | 'strip35';
  guestGalleryMode: 'own_only' | 'all_photos';
  allowLikes: boolean;
  eventDate: string;
  selectedTier: PackageTierId;
}

const DEFAULT_WIZARD_STATE: WizardState = {
  eventCategory: 'wedding',
  title: '',
  slug: '',
  email: '',
  password: '',
  lockedPreset: '',
  revealMode: 'live',
  revealAt: '',
  tableCardLabel: 'THE WEDDING OF',
  tableCardMessage: 'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Kuma Vault.',
  tableCardTheme: 'cream',
  frameTheme: 'paper',
  guestGalleryMode: 'own_only',
  allowLikes: true,
  eventDate: new Date().toISOString().slice(0, 10),
  selectedTier: 'pax_50',
};

const STORAGE_KEY = 'kuma_create_wizard_v1';

const CATEGORY_CARDS = [
  {
    id: 'wedding',
    title: 'Pernikahan & Resepsi',
    sub: 'Akad, Resepsi & Intimate Dinner',
    tag: 'THE WEDDING OF',
    sampleCouple: 'Raka & Nadya',
    accentBg: 'from-[#E8DDD0] via-[#F7F4EF] to-[#DFD3C3]',
    badgeColor: 'bg-[#B83A2D] text-[#F7F4EF]',
    iconType: 'rings',
  },
  {
    id: 'engagement',
    title: 'Lamaran & Sangjit',
    sub: 'Pertunangan & Keluarga Inti',
    tag: 'ENGAGEMENT DAY',
    sampleCouple: 'Dimas & Alya',
    accentBg: 'from-[#EFE3D8] via-[#F7F4EF] to-[#E2CFC0]',
    badgeColor: 'bg-[#1C1B19] text-[#F7F4EF]',
    iconType: 'spark',
  },
  {
    id: 'birthday',
    title: 'Ulang Tahun & Sweet 17',
    sub: 'Birthday Bash, Dinner & Sahabat',
    tag: 'BIRTHDAY BASH',
    sampleCouple: '24th Chapter · Clara',
    accentBg: 'from-[#F3DEC9] via-[#F7F4EF] to-[#E8C8B0]',
    badgeColor: 'bg-[#B83A2D] text-[#F7F4EF]',
    iconType: 'cake',
  },
  {
    id: 'graduation',
    title: 'Wisuda & Komunitas',
    sub: 'Graduation, Reuni & Perayaan',
    tag: 'CELEBRATION',
    sampleCouple: 'Class of 2026',
    accentBg: 'from-[#E2E4DC] via-[#F7F4EF] to-[#D1D5C8]',
    badgeColor: 'bg-[#1C1B19] text-[#F7F4EF]',
    iconType: 'cap',
  },
  {
    id: 'corporate',
    title: 'Acara Perusahaan',
    sub: 'Brand Launch, Gathering & Outing',
    tag: 'OFFICIAL EVENT',
    sampleCouple: 'Annual Gathering',
    accentBg: 'from-[#DFDBD4] via-[#F7F4EF] to-[#CFC9BE]',
    badgeColor: 'bg-[#1C1B19] text-[#F7F4EF]',
    iconType: 'camera',
  },
];

const PRESET_OPTIONS = [
  {
    id: '',
    name: 'Bebas Pilih Tamu (4 Preset)',
    desc: 'Tamu bisa berganti antara Ginger, Salatiga, Mono, & Digicam.',
    filterCss: 'sepia(0.14) saturate(1.18) contrast(1.05)',
    filmCode: 'MULTI-ROLL',
  },
  {
    id: 'ginger',
    name: 'Kuma Ginger 400',
    desc: 'Tone hangat keemasan khas roll film 35mm.',
    filterCss: 'sepia(0.24) saturate(1.28) contrast(1.08) brightness(1.02)',
    filmCode: 'GNG-400',
  },
  {
    id: 'salatiga',
    name: 'Salatiga 200',
    desc: 'Warna natural sejuk dengan kontras lembut.',
    filterCss: 'saturate(0.92) contrast(1.08) hue-rotate(-8deg) brightness(1.03)',
    filmCode: 'SLG-200',
  },
  {
    id: 'kopeng',
    name: 'Kopeng Mono',
    desc: 'Hitam putih klasik penuh emosi dan grain.',
    filterCss: 'grayscale(1) contrast(1.28) brightness(0.98)',
    filmCode: 'KPG-BW',
  },
  {
    id: 'digicam',
    name: 'Digicam 04',
    desc: 'Nostalgia kamera saku awal 2000-an.',
    filterCss: 'saturate(1.36) contrast(1.14) brightness(1.05)',
    filmCode: 'DGC-04',
  },
];

function slugify(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

function CategoryIllustration({ type }: { type: string }) {
  if (type === 'rings') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9 text-[#B83A2D]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="25" cy="22" r="10" />
        <circle cx="39" cy="22" r="10" />
        <path d="M32 9l2.5 3.5L32 16l-2.5-3.5L32 9z" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (type === 'spark') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9 text-[#B83A2D]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M32 6v28M18 20h28M22 10l20 20M42 10L22 30" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'cake') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9 text-[#B83A2D]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="16" y="18" width="32" height="14" rx="3" />
        <path d="M16 24c4 2 8-2 12 0s8-2 12 0 6-1 8 0" />
        <path d="M32 10v8" strokeLinecap="round" />
        <circle cx="32" cy="7" r="2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (type === 'cap') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9 text-[#B83A2D]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 17l20-8 20 8-20 8-20-8z" />
        <path d="M20 21v8c0 3 24 3 24 0v-8" />
        <path d="M50 18v10" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 40" className="w-14 h-9 text-[#B83A2D]" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="14" y="11" width="36" height="22" rx="4" />
      <circle cx="32" cy="22" r="6" />
      <path d="M23 11l2-4h14l2 4" />
    </svg>
  );
}

function DecorativeQrMatrix({ dark = true }: { dark?: boolean }) {
  const fill = dark ? '#1C1B19' : '#F7F4EF';
  return (
    <svg viewBox="0 0 100 100" className="w-24 h-24 mx-auto">
      {/* Finder top-left */}
      <rect x="6" y="6" width="26" height="26" rx="4" fill="none" stroke={fill} strokeWidth="5" />
      <rect x="14" y="14" width="10" height="10" rx="1.5" fill={fill} />
      {/* Finder top-right */}
      <rect x="68" y="6" width="26" height="26" rx="4" fill="none" stroke={fill} strokeWidth="5" />
      <rect x="76" y="14" width="10" height="10" rx="1.5" fill={fill} />
      {/* Finder bottom-left */}
      <rect x="6" y="68" width="26" height="26" rx="4" fill="none" stroke={fill} strokeWidth="5" />
      <rect x="14" y="76" width="10" height="10" rx="1.5" fill={fill} />
      {/* Data modules */}
      <rect x="42" y="8" width="6" height="6" fill={fill} />
      <rect x="54" y="14" width="6" height="12" fill={fill} />
      <rect x="40" y="26" width="8" height="6" fill={fill} />
      <rect x="8" y="42" width="12" height="6" fill={fill} />
      <rect x="26" y="46" width="6" height="12" fill={fill} />
      <rect x="42" y="42" width="16" height="16" rx="3" fill="#B83A2D" />
      <rect x="66" y="42" width="8" height="6" fill={fill} />
      <rect x="82" y="44" width="10" height="10" fill={fill} />
      <rect x="42" y="66" width="6" height="14" fill={fill} />
      <rect x="54" y="70" width="12" height="6" fill={fill} />
      <rect x="72" y="68" width="8" height="8" fill={fill} />
      <rect x="84" y="80" width="10" height="12" fill={fill} />
      <rect x="56" y="84" width="18" height="8" fill={fill} />
    </svg>
  );
}

function SampleAnalogScene({
  filterCss = 'none',
  caption = 'Momen Hangat · Meja 04',
}: {
  filterCss?: string;
  caption?: string;
}) {
  return (
    <div
      style={{ filter: filterCss }}
      className="relative w-full h-full bg-gradient-to-br from-[#D98A4E] via-[#B85A3A] to-[#2B221E] flex flex-col justify-between p-3.5 text-[#F7F4EF] overflow-hidden transition-all duration-300"
    >
      {/* Cahaya bokeh & siluet artistik */}
      <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-amber-200/25 blur-xl" />
      <div className="absolute bottom-6 left-4 w-24 h-24 rounded-full bg-[#F7F4EF]/15 blur-lg" />
      <div className="relative z-10 flex items-center justify-between text-[9px] font-mono opacity-85">
        <span>35MM · ISO 400</span>
        <span>EXP 12/24</span>
      </div>
      <div className="relative z-10 my-auto text-center space-y-1">
        <div className="w-11 h-11 rounded-full border border-white/40 mx-auto flex items-center justify-center backdrop-blur-[1px]">
          <span className="w-2 h-2 rounded-full bg-amber-300" />
        </div>
        <p className="font-serif italic text-base drop-shadow">{caption}</p>
      </div>
      <div className="relative z-10 flex items-center justify-between text-[9px] font-mono text-amber-200/90">
        <span>KUMA OPTICS</span>
        <span>01 · 12 · 26</span>
      </div>
    </div>
  );
}

function KumaCreateWizardContent() {
  const params = useParams<{ step?: string[] }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawSegment = params?.step?.[0] || 'category';
  const currentStepIndex = Math.max(
    0,
    STEP_ORDER.findIndex((s) => s.key === rawSegment)
  );
  const currentStep = STEP_ORDER[currentStepIndex];

  const { data: sessionData, isPending: isSessionPending } = useSession();
  const [form, setForm] = useState<WizardState>(DEFAULT_WIZARD_STATE);

  useEffect(() => {
    if (isSessionPending) return;
    if (!sessionData?.user) {
      // Guest builder diizinkan tanpa login di awal
      return;
    }
    const u = sessionData.user as { email: string; name?: string; emailVerified?: boolean };
    if (!u.emailVerified) {
      // Verifikasi ditangani di checkout
      return;
    }
    setForm((prev) => ({
      ...prev,
      email: u.email,
      title: prev.title || (u.name ? `Acara ${u.name}` : ''),
    }));
  }, [sessionData, isSessionPending, router]);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [slugTouched, setSlugTouched] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = useState<'trial' | 'paid' | null>(null);
  const [sampleLiked, setSampleLiked] = useState<boolean>(true);

  const [qrisModal, setQrisModal] = useState<{
    slug: string;
    orderId: string;
    qrImageUrl: string | null;
    amount: number;
    packageName: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed: Partial<WizardState> = saved ? JSON.parse(saved) : {};
      const queryTier = searchParams.get('tier') as PackageTierId | null;
      const validQueryTier =
        queryTier && KUMA_PACKAGES.some((p) => p.id === queryTier && p.id !== 'trial_5')
          ? queryTier
          : undefined;

      setForm((prev) => ({
        ...prev,
        ...parsed,
        ...(validQueryTier ? { selectedTier: validQueryTier } : {}),
      }));
    } catch {}
    setHydrated(true);
  }, [searchParams]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {}
  }, [form, hydrated]);

  const paidPackages = KUMA_PACKAGES.filter((p) => p.id !== 'trial_5');
  const selectedPaidIndex = Math.max(
    0,
    paidPackages.findIndex((p) => p.id === form.selectedTier)
  );
  const activePaidPkg = paidPackages[selectedPaidIndex] || paidPackages[1];

  const activePresetObj =
    PRESET_OPTIONS.find((p) => p.id === form.lockedPreset) || PRESET_OPTIONS[0];

  const goToStep = (idx: number) => {
    setErrorMsg(null);
    const target = STEP_ORDER[Math.max(0, Math.min(STEP_ORDER.length - 1, idx))];
    router.push(target.path);
  };

  const handleNext = () => {
    if (currentStep.key === 'name') {
      if (form.title.trim().length < 3) {
        setErrorMsg('Nama acara minimal 3 karakter.');
        return;
      }
      if (slugify(form.slug || form.title).length < 3) {
        setErrorMsg('Link acara minimal 3 karakter huruf atau angka.');
        return;
      }
      
      
    }
    goToStep(currentStepIndex + 1);
  };

  const handleFinalize = async (mode: 'trial' | 'paid') => {
    setErrorMsg(null);

    if (form.title.trim().length < 3) {
      setErrorMsg('Nama acara minimal 3 karakter. Kembali ke langkah 2 untuk melengkapinya.');
      return;
    }

    setSubmittingMode(mode);
    try {
      const cleanSlug = slugify(form.slug || form.title);
      const createRes = await fetch('/api/events/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventCategory: form.eventCategory,
          title: form.title.trim(),
          slug: cleanSlug,
          email: form.email.trim(),
          password: form.password,
          lockedPreset: form.lockedPreset || null,
          revealMode: form.revealMode,
          revealAt: form.revealMode === 'scheduled' && form.revealAt ? form.revealAt : null,
          tableCardLabel: form.tableCardLabel,
          tableCardMessage: form.tableCardMessage,
          frameTheme: form.frameTheme,
          guestGalleryMode: form.guestGalleryMode,
          allowLikes: form.allowLikes,
          eventDate: form.eventDate,
          packageTier: mode === 'trial' ? 'trial_5' : activePaidPkg.id,
        }),
      });

      const createJson = await createRes.json();
      if (!createRes.ok || !createJson.ok) {
        setErrorMsg(createJson.error || 'Gagal membuat acara.');
        setSubmittingMode(null);
        return;
      }

      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}

      if (mode === 'trial') {
        router.push(`/dashboard/${createJson.slug}`);
        return;
      }

      if (!createJson.accessToken) {
        router.push(`/dashboard/${createJson.slug}`);
        return;
      }

      const payRes = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${createJson.accessToken}`,
        },
        body: JSON.stringify({
          slug: createJson.slug,
          packageTier: activePaidPkg.id,
        }),
      });

      const payJson = await payRes.json();
      if (!payRes.ok || !payJson.ok) {
        setErrorMsg(
          payJson.error ||
            'Acara berhasil dibuat, tetapi QRIS gagal dimuat. Kamu bisa melanjutkan pembayaran dari Dashboard.'
        );
        setSubmittingMode(null);
        return;
      }

      setQrisModal({
        slug: createJson.slug,
        orderId: payJson.orderId,
        qrImageUrl: payJson.qrImageUrl,
        amount: payJson.amount || activePaidPkg.price,
        packageName: activePaidPkg.name,
      });
    } catch {
      setErrorMsg('Gangguan jaringan saat memproses acara. Silakan coba kembali.');
    } finally {
      setSubmittingMode(null);
    }
  };

  const progressPct = Math.round(((currentStepIndex + 1) / STEP_ORDER.length) * 100);

  if (currentStep.key === 'checkout') {
    return (
      <KumaGuestCheckout
        draft={{
          eventCategory: form.eventCategory,
          title: form.title,
          slug: form.slug,
          email: form.email,
          lockedPreset: form.lockedPreset,
          revealMode: form.revealMode,
          revealAt: form.revealAt,
          tableCardLabel: form.tableCardLabel,
          tableCardMessage: form.tableCardMessage,
          tableCardTheme: form.tableCardTheme,
          frameTheme: form.frameTheme,
          guestGalleryMode: form.guestGalleryMode,
          eventDate: form.eventDate,
          selectedTier: form.selectedTier,
        }}
        sessionEmail={sessionData?.user?.email}
        onUpdateTier={(tier) => setForm((prev) => ({ ...prev, selectedTier: tier }))}
        onUpdateEmail={(emailVal) => setForm((prev) => ({ ...prev, email: emailVal }))}
        onBack={() => router.push('/create/guests')}
      />
    );
  }
  return (
    <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex flex-col">
      <style>{`
        @keyframes kumaStepEnter {
          0% {
            opacity: 0;
            transform: translateY(14px) scale(0.99);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-kuma-step {
          animation: kumaStepEnter 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* Header Wizard */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/95 backdrop-blur border-b border-[#DFD9CE]">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <span className="w-7 h-7 rounded-full bg-[#1C1B19] text-[#F7F4EF] flex items-center justify-center font-mono text-xs">
              k.
            </span>
            <span>
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
          </Link>

          {/* Indikator Step Pills */}
          <div className="hidden sm:flex items-center gap-1.5">
            {STEP_ORDER.map((st, idx) => (
              <span
                key={st.key}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentStepIndex
                    ? 'w-6 bg-[#B83A2D]'
                    : idx < currentStepIndex
                    ? 'w-2.5 bg-[#1C1B19]'
                    : 'w-2 bg-[#DFD9CE]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[#57534E]">
              {currentStepIndex + 1} / {STEP_ORDER.length}
            </span>
            <Link
              href="/"
              className="text-xs font-medium text-[#57534E] hover:text-[#1C1B19]"
            >
              Tutup
            </Link>
          </div>
        </div>
        <div className="w-full h-1 bg-[#EFECE6]">
          <div
            className="h-full bg-[#B83A2D] transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Konten Langkah dengan Animasi Transisi */}
      <div
        key={currentStep.key}
        className="animate-kuma-step flex-1 max-w-3xl w-full mx-auto px-4 py-8 sm:py-12"
      >
        {errorMsg && (
          <div className="mb-6 bg-[#B83A2D]/10 border border-[#B83A2D] text-[#B83A2D] text-xs font-medium px-4 py-3 rounded-2xl">
            {errorMsg}
          </div>
        )}

        {/* LANGKAH 1: KATEGORI DENGAN VISUAL PRATINJAU (/create) */}
        {currentStep.key === 'category' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                01 · JENIS MOMEN
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Acara apa yang sedang dirayakan?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Setiap kategori hadir dengan pratinjau tata letak kartu meja QR dan suasana Kuma Vault.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CATEGORY_CARDS.map((cat) => {
                const active = form.eventCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        eventCategory: cat.id,
                        tableCardLabel: cat.tag,
                      }))
                    }
                    className={`group text-left rounded-3xl border overflow-hidden transition-all duration-300 ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19] shadow-xl -translate-y-0.5'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19] hover:-translate-y-0.5'
                    }`}
                  >
                    {/* Visual Pratinjau Mini Kartu Acara */}
                    <div
                      className={`h-32 bg-gradient-to-br ${cat.accentBg} p-3.5 flex flex-col justify-between relative overflow-hidden border-b border-[#DFD9CE]/60`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-[9px] font-bold tracking-wider px-2 py-0.5 rounded-full ${cat.badgeColor}`}
                        >
                          {cat.tag}
                        </span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-[#B83A2D] text-white text-[10px] flex items-center justify-center font-bold">
                            âœ“
                          </span>
                        )}
                      </div>

                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="font-serif italic text-lg text-[#1C1B19] leading-tight">
                            {cat.sampleCouple}
                          </p>
                          <p className="font-mono text-[9px] text-[#57534E]">
                            24 EXP · KUMA VAULT
                          </p>
                        </div>
                        <div className="transform group-hover:scale-105 transition-transform">
                          <CategoryIllustration type={cat.iconType} />
                        </div>
                      </div>
                    </div>

                    {/* Label Kategori */}
                    <div className="p-4">
                      <p className="font-semibold text-sm">{cat.title}</p>
                      <p
                        className={`text-xs mt-0.5 ${
                          active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                        }`}
                      >
                        {cat.sub}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* LANGKAH 2: IDENTITAS ACARA (/create/name) */}
        {currentStep.key === 'name' && (
          <div className="space-y-8">
            <div className="max-w-xl">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                02 · IDENTITAS ACARA
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1.5 leading-tight">
                Beri nama acara & tautan kamera
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-2 leading-relaxed">
                Tautan ini akan menjadi alamat ruang kamera tamu yang dibuka saat mereka memindai QR Code di meja acaramu.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Form Kiri */}
              <div className="lg:col-span-7 bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-5">
                  <div>
                    <label className="text-xs font-bold tracking-wide text-[#1C1B19] block mb-2">
                      Nama Acara atau Pasangan
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Pernikahan Daffa & Hani"
                      value={form.title}
                      onChange={(e) => {
                        const nextTitle = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          title: nextTitle,
                          slug: slugTouched ? prev.slug : slugify(nextTitle),
                        }));
                      }}
                      className="w-full px-4 py-3.5 rounded-2xl bg-[#F7F4EF] border border-[#DFD9CE] focus:border-[#1C1B19] text-sm font-medium outline-none transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold tracking-wide text-[#1C1B19]">
                        Tautan Kamera Tamu
                      </label>
                      <span className="font-mono text-[10px] text-[#78716C]">
                        Dapat diubah kapan saja
                      </span>
                    </div>
                    <div className="flex items-center bg-[#F7F4EF] border border-[#DFD9CE] focus-within:border-[#1C1B19] rounded-2xl px-4 py-3.5 transition">
                      <span className="font-mono text-xs text-[#78716C] shrink-0 select-none">
                        kuma.id/e/
                      </span>
                      <input
                        type="text"
                        placeholder="daffa-hani"
                        value={form.slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                        }}
                        className="w-full bg-transparent font-mono text-xs sm:text-sm font-bold text-[#1C1B19] outline-none ml-1"
                      />
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[#78716C] pt-2 border-t border-[#DFD9CE]/80">
                  Belum perlu membuat akun—pengaturanmu tersimpan otomatis hingga tahap ringkasan akhir.
                </p>
              </div>

              {/* Pratinjau Layar Tamu (Kanan) */}
              <div className="lg:col-span-5 bg-[#1C1B19] text-[#F7F4EF] rounded-3xl p-6 flex flex-col justify-between shadow-xl border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#E07A5F] uppercase tracking-widest font-semibold">
                    PRATINJAU KAMERA TAMU
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                </div>

                <div className="my-5 bg-[#262421] rounded-2xl p-5 border border-white/10 space-y-4">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#A8A29E]">
                    <span className="font-bold text-[#F7F4EF]">kuma.</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#F7F4EF]">
                      24 / 24 EXP
                    </span>
                  </div>

                  <div className="space-y-1 pt-1">
                    <p className="font-mono text-[9px] uppercase tracking-widest text-[#A8A29E]">
                      {form.tableCardLabel || 'THE WEDDING OF'}
                    </p>
                    <p className="font-serif text-2xl text-[#F7F4EF] leading-snug break-words">
                      {form.title.trim() || 'Nama Acara Kamu'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between font-mono text-[11px]">
                    <span className="text-amber-300/90 truncate">
                      kuma.id/e/{slugify(form.slug || form.title) || 'nama-acara'}
                    </span>
                    <span className="text-[10px] text-[#A8A29E] shrink-0 ml-2">
                      35mm
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#A8A29E] leading-relaxed">
                  Tampilan header yang langsung dilihat tamu saat memindai QR Code.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 3: PRESET FILM DENGAN PRATINJAU WARNA (/create/preset) */}
        {currentStep.key === 'preset' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                03 · KARAKTER WARNA FILM
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Pilih preset tone analog acara
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Lihat langsung perbedaan nuansa warna film pada pratinjau di samping.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-2.5">
                {PRESET_OPTIONS.map((p) => {
                  const active = form.lockedPreset === p.id;
                  return (
                    <button
                      key={p.id || 'free'}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, lockedPreset: p.id }))}
                      className={`w-full text-left p-4 rounded-2xl border transition-all ${
                        active
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19] shadow-md'
                          : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm">{p.name}</p>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#B83A2D]/20 text-[#B83A2D]">
                          {p.filmCode}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                        }`}
                      >
                        {p.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Pratinjau Tone Preset Real-Time */}
              <div className="lg:col-span-5 bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-4 space-y-3">
                <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-[#DFD9CE] shadow-inner">
                  <SampleAnalogScene
                    filterCss={activePresetObj.filterCss}
                    caption={activePresetObj.name}
                  />
                </div>
                <p className="text-center font-mono text-[10px] text-[#57534E]">
                  SIMULASI TONE · {activePresetObj.filmCode}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 4: REVEAL VAULT (/create/reveal) */}
        {currentStep.key === 'reveal' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                04 · KONTROL KUMA VAULT
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Kapan hasil foto boleh dilihat?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Hadirkan sensasi menunggu cuci cetak roll film seperti kamera sekali pakai sungguhan.
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'live',
                  badge: 'INSTAN',
                  title: 'Live Reveal (Langsung Muncul)',
                  desc: 'Tamu dapat langsung melihat hasil jepretan di Kuma Vault sesaat setelah memotret.',
                },
                {
                  id: 'locked',
                  badge: 'EKSKLUSIF HOST',
                  title: 'Kunci Hingga Dibuka Manual oleh Host',
                  desc: 'Foto disimpan rahasia di Kuma Vault sampai kamu menekan tombol buka di Dashboard.',
                },
                {
                  id: 'scheduled',
                  badge: 'CUCI CETAK',
                  title: 'Terjadwal Otomatis (Countdown)',
                  desc: 'Vault terkunci rapat dan terbuka serentak pada tanggal & jam yang kamu tentukan.',
                },
              ].map((opt) => {
                const active = form.revealMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        revealMode: opt.id as WizardState['revealMode'],
                      }))
                    }
                    className={`w-full text-left p-5 rounded-2xl border transition-all ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19] shadow-md'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm">{opt.title}</p>
                      <span className="font-mono text-[9px] px-2 py-0.5 rounded-full bg-[#B83A2D] text-white">
                        {opt.badge}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}

              {form.revealMode === 'scheduled' && (
                <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4">
                  <label className="text-xs font-semibold block mb-1.5">
                    Tanggal & Jam Buka Kuma Vault
                  </label>
                  <input
                    type="datetime-local"
                    value={form.revealAt}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, revealAt: e.target.value }))
                    }
                    className="px-4 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* LANGKAH 5: KARTU MEJA QR DENGAN PRATINJAU A6 REALISTIS (/create/card) */}
        {currentStep.key === 'card' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                05 · KARTU MEJA A6
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Desain & pratinjau kartu meja QR
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Kartu meja A6 ini siap diunduh dari Dashboard Host untuk diletakkan di meja tamu.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-6 bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-5 sm:p-6 space-y-4">
                <div>
                  <label className="text-xs font-semibold block mb-1.5">
                    Tema Warna Kartu
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, tableCardTheme: 'cream' }))}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                        form.tableCardTheme === 'cream'
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                          : 'bg-[#F7F4EF] text-[#1C1B19] border-[#DFD9CE]'
                      }`}
                    >
                      Warm Cream
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, tableCardTheme: 'terracotta' }))
                      }
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                        form.tableCardTheme === 'terracotta'
                          ? 'bg-[#B83A2D] text-[#F7F4EF] border-[#B83A2D]'
                          : 'bg-[#F7F4EF] text-[#1C1B19] border-[#DFD9CE]'
                      }`}
                    >
                      Terracotta Crimson
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold block mb-1.5">
                    Label Header Kartu
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.tableCardLabel}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tableCardLabel: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold block mb-1.5">
                    Pesan Ajakan untuk Tamu
                  </label>
                  <textarea
                    rows={3}
                    maxLength={180}
                    value={form.tableCardMessage}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tableCardMessage: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs"
                  />
                </div>
              </div>

              {/* Pratinjau Visual Kartu Meja A6 Berdiri */}
              <div className="lg:col-span-6 flex justify-center">
                <div className="relative w-full max-w-[290px]">
                  <div
                    className={`rounded-[28px] p-6 text-center space-y-4 shadow-2xl border-2 transition-all duration-300 ${
                      form.tableCardTheme === 'terracotta'
                        ? 'bg-[#B83A2D] text-[#F7F4EF] border-[#9E3024]'
                        : 'bg-[#F7F4EF] text-[#1C1B19] border-[#DFD9CE]'
                    }`}
                  >
                    <div
                      className={`border rounded-2xl p-5 space-y-3.5 ${
                        form.tableCardTheme === 'terracotta'
                          ? 'border-[#F7F4EF]/30'
                          : 'border-[#1C1B19]/15'
                      }`}
                    >
                      <p
                        className={`font-mono text-[10px] tracking-[0.2em] font-bold uppercase ${
                          form.tableCardTheme === 'terracotta'
                            ? 'text-amber-200'
                            : 'text-[#B83A2D]'
                        }`}
                      >
                        {form.tableCardLabel || 'MEJA TAMU'}
                      </p>

                      <h3 className="font-serif text-2xl leading-snug">
                        {form.title.trim() || 'Nama Acara Kamu'}
                      </h3>

                      <div
                        className={`p-3 rounded-2xl inline-block ${
                          form.tableCardTheme === 'terracotta'
                            ? 'bg-[#1C1B19]/30'
                            : 'bg-[#EFECE6]'
                        }`}
                      >
                        <DecorativeQrMatrix dark={form.tableCardTheme !== 'terracotta'} />
                      </div>

                      <p
                        className={`text-[11px] leading-relaxed ${
                          form.tableCardTheme === 'terracotta'
                            ? 'text-[#F7F4EF]/90'
                            : 'text-[#57534E]'
                        }`}
                      >
                        {form.tableCardMessage}
                      </p>

                      <div className="pt-2 border-t border-current/10 flex items-center justify-between font-mono text-[9px] opacity-75">
                        <span>kuma.</span>
                        <span>24 EXP · NO APP</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 6: BINGKAI FOTO DENGAN PRATINJAU POLAROID (/create/frame) */}
        {currentStep.key === 'frame' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                06 · BINGKAI CETAK ANALOG
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Pilih gaya bingkai hasil foto
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Setiap foto tamu otomatis dibingkai dan diberi stempel tanggal analog.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                {[
                  {
                    id: 'paper',
                    title: 'Warm Paper',
                    desc: 'Bingkai kertas krem klasik #F7F4EF dengan stempel tanggal.',
                    swatch: 'bg-[#F7F4EF] border-[#DFD9CE]',
                  },
                  {
                    id: 'terracotta',
                    title: 'Terracotta Edition',
                    desc: 'Aksen garis merah bata khas identitas kuma.',
                    swatch: 'bg-[#B83A2D] border-[#B83A2D]',
                  },
                  {
                    id: 'strip35',
                    title: '35mm Film Strip',
                    desc: 'Bingkai gelap ala klise film 35mm negatif.',
                    swatch: 'bg-[#1C1B19] border-[#1C1B19]',
                  },
                ].map((fr) => {
                  const active = form.frameTheme === fr.id;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          frameTheme: fr.id as WizardState['frameTheme'],
                        }))
                      }
                      className={`w-full text-left p-4 rounded-2xl border flex items-center gap-4 transition ${
                        active
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19] shadow-md'
                          : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-xl border shrink-0 ${fr.swatch}`} />
                      <div>
                        <p className="font-semibold text-sm">{fr.title}</p>
                        <p
                          className={`text-xs mt-0.5 ${
                            active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                          }`}
                        >
                          {fr.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Pratinjau Polaroid / Bingkai */}
              <div className="lg:col-span-5 flex justify-center">
                <div
                  className={`w-64 p-3.5 pb-6 rounded-2xl shadow-xl border transition-all duration-300 ${
                    form.frameTheme === 'strip35'
                      ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#2B2926]'
                      : form.frameTheme === 'terracotta'
                      ? 'bg-[#B83A2D] text-[#F7F4EF] border-[#9E3024]'
                      : 'bg-[#F7F4EF] text-[#1C1B19] border-[#DFD9CE]'
                  }`}
                >
                  <div className="aspect-[4/5] rounded-xl overflow-hidden">
                    <SampleAnalogScene
                      filterCss={activePresetObj.filterCss}
                      caption={form.title.trim() || 'Momen Spesial'}
                    />
                  </div>
                  <div className="pt-3 flex items-center justify-between font-mono text-[10px]">
                    <span className="font-bold">kuma.</span>
                    <span className="opacity-75">01 · 12 · 26</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 7: VISIBILITAS GALERI (/create/visibility) */}
        {currentStep.key === 'visibility' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                07 · PRIVASI KUMA VAULT
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Atur visibilitas foto antar tamu
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Host selalu dapat melihat & mengunduh semua foto HD dari seluruh tamu.
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'own_only',
                  title: 'Hanya Foto Milik Sendiri (Privasi Terjaga)',
                  desc: 'Setiap tamu hanya melihat 24 jepretan dari perangkatnya sendiri di Kuma Vault.',
                },
                {
                  id: 'all_photos',
                  title: 'Galeri Bersama (Semua Tamu Saling Melihat)',
                  desc: 'Seluruh foto yang tidak disembunyikan Host tampil bersama-sama untuk semua tamu.',
                },
              ].map((vis) => {
                const active = form.guestGalleryMode === vis.id;
                return (
                  <button
                    key={vis.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        guestGalleryMode: vis.id as WizardState['guestGalleryMode'],
                      }))
                    }
                    className={`w-full text-left p-5 rounded-2xl border transition ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <p className="font-semibold text-sm">{vis.title}</p>
                    <p
                      className={`text-xs mt-1 ${
                        active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                      }`}
                    >
                      {vis.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* LANGKAH 8: FITUR LIKES DENGAN KARTU INTERAKTIF (/create/likes) */}
        {currentStep.key === 'likes' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                08 · INTERAKSI GALERI
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Izinkan tamu menyukai (Like) foto?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Membantu kamu menemukan momen paling favorit pilihan para tamu di akhir acara.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  val: true,
                  title: 'Aktifkan Tombol Suka (â™¥)',
                  desc: 'Tamu dapat memberi tanda favorit pada momen terbaik di Vault.',
                },
                {
                  val: false,
                  title: 'Nonaktifkan Tombol Suka',
                  desc: 'Tampilan galeri bersih fokus pada foto tanpa penghitung like.',
                },
              ].map((lk) => {
                const active = form.allowLikes === lk.val;
                return (
                  <button
                    key={String(lk.val)}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, allowLikes: lk.val }))}
                    className={`text-left p-5 rounded-2xl border transition ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <p className="font-semibold text-sm">{lk.title}</p>
                    <p
                      className={`text-xs mt-1 ${
                        active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                      }`}
                    >
                      {lk.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {form.allowLikes && (
              <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 flex items-center justify-between max-w-sm">
                <span className="text-xs text-[#57534E]">Pratinjau tombol apresiasi:</span>
                <button
                  type="button"
                  onClick={() => setSampleLiked((p) => !p)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    sampleLiked
                      ? 'bg-[#B83A2D] text-white'
                      : 'bg-[#F7F4EF] text-[#1C1B19] border border-[#DFD9CE]'
                  }`}
                >
                  {sampleLiked ? 'â™¥ 18 Suka' : 'â™¡ 17 Suka'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* LANGKAH 9: TANGGAL ACARA (/create/dates) */}
        {currentStep.key === 'dates' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                09 · JADWAL ACARA
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Kapan acara berlangsung?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Masa aktif penyimpanan Kuma Vault dihitung setelah tanggal acara selesai sehingga aman dari risiko kedaluwarsa sebelum hari-H.
              </p>
            </div>

            <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 space-y-3">
              <label className="text-xs font-semibold block">Tanggal Pelaksanaan</label>
              <input
                type="date"
                value={form.eventDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, eventDate: e.target.value }))
                }
                className="w-full sm:w-64 px-4 py-3 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-sm font-mono"
              />
            </div>
          </div>
        )}

        {/* LANGKAH 10: JUMLAH TAMU & PILIHAN BAYAR ATAU COBA GRATIS (/create/guests) */}
        {currentStep.key === 'guests' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                10 · KAPASITAS TAMU & AKTIVASI
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Pilih kapasitas tamu atau mulai coba gratis
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Geser untuk memilih paket acara penuh, atau uji coba gratis untuk 5 perangkat terlebih dahulu.
              </p>
            </div>

            <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 space-y-5">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#B83A2D] font-bold">
                    {activePaidPkg.name}
                  </span>
                  <p className="font-serif text-3xl sm:text-4xl mt-0.5">
                    {activePaidPkg.maxGuests >= 999999
                      ? 'Unlimited Tamu'
                      : `${activePaidPkg.maxGuests} Tamu`}
                  </p>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    24 EXP per tamu · Download Master HD + ZIP · Aktif 30 hari pasca-acara
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-serif text-2xl sm:text-3xl text-[#1C1B19]">
                    Rp {activePaidPkg.price.toLocaleString('id-ID')}
                  </p>
                  <p className="font-mono text-[10px] text-[#57534E]">SEKALI BAYAR</p>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={paidPackages.length - 1}
                step={1}
                value={selectedPaidIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  const chosen = paidPackages[idx];
                  if (chosen) {
                    setForm((prev) => ({ ...prev, selectedTier: chosen.id }));
                  }
                }}
                className="w-full accent-[#B83A2D] cursor-pointer"
              />

              <div className="flex justify-between font-mono text-[10px] text-[#57534E]">
                {paidPackages.map((p) => (
                  <span key={p.id}>
                    {p.maxGuests >= 999999 ? '∞' : p.maxGuests}
                  </span>
                ))}
              </div>

              <div className="pt-3 border-t border-[#DFD9CE] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submittingMode !== null}
                  onClick={() => void handleFinalize('paid')}
                  className="w-full py-3.5 px-5 rounded-full bg-[#B83A2D] hover:bg-[#9E3024] text-[#F7F4EF] font-semibold text-xs sm:text-sm transition shadow-md"
                >
                  {submittingMode === 'paid'
                    ? 'Menyiapkan QRIS...'
                    : `Bayar Paket (${activePaidPkg.maxGuests >= 999999 ? 'Unlimited' : activePaidPkg.maxGuests + ' Pax'})`}
                </button>

                <button
                  type="button"
                  disabled={submittingMode !== null}
                  onClick={() => void handleFinalize('trial')}
                  className="w-full py-3.5 px-5 rounded-full bg-[#1C1B19] hover:bg-[#2E2C29] text-[#F7F4EF] font-semibold text-xs sm:text-sm transition"
                >
                  {submittingMode === 'trial'
                    ? 'Membuat Roll Trial...'
                    : 'Coba Gratis (5 Tamu)'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Navigasi Bawah Wizard */}
        <div className="mt-8 flex items-center justify-between">
          {currentStepIndex > 0 ? (
            <button
              type="button"
              onClick={() => goToStep(currentStepIndex - 1)}
              className="px-5 py-2.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] hover:border-[#1C1B19] text-xs font-semibold transition"
            >
              ← Sebelumnya
            </button>
          ) : (
            <span />
          )}

          {currentStepIndex < STEP_ORDER.length - 1 && (
            <button
              type="button"
              onClick={handleNext}
              className="px-7 py-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition shadow-sm"
            >
              Lanjut →
            </button>
          )}
        </div>
      </div>

      {/* Modal QRIS Langsung Setelah Memilih Bayar di Langkah 10 */}
      {qrisModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#B83A2D] font-bold">
              PEMBAYARAN QRIS INSTAN
            </span>
            <h2 className="font-serif text-2xl">{qrisModal.packageName}</h2>
            <p className="font-serif text-3xl text-[#1C1B19]">
              Rp {qrisModal.amount.toLocaleString('id-ID')}
            </p>

            {qrisModal.qrImageUrl ? (
              <div className="bg-white p-3 rounded-2xl border border-[#DFD9CE] inline-block">
                <img
                  src={qrisModal.qrImageUrl}
                  alt="QRIS Pembayaran kuma."
                  className="w-52 h-52 object-contain mx-auto"
                />
              </div>
            ) : (
              <p className="text-xs text-[#57534E]">
                Silakan lanjutkan pembayaran melalui Dashboard Host.
              </p>
            )}

            <p className="text-[11px] text-[#57534E] leading-relaxed">
              Pindai QRIS memakai GoPay, OVO, DANA, ShopeePay, atau Mobile Banking. Paket langsung aktif otomatis setelah pembayaran masuk.
            </p>

            <button
              type="button"
              onClick={() => router.push(`/dashboard/${qrisModal.slug}`)}
              className="w-full py-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition"
            >
              Buka Dashboard Acara →
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function KumaCreateWizardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F4EF] flex items-center justify-center font-mono text-xs text-[#57534E]">
          MEMUAT STUDIO KUMA...
        </div>
      }
    >
      <KumaCreateWizardContent />
    </Suspense>
  );
}
