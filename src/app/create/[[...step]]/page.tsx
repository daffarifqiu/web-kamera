'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { KumaLogo } from '@/components/KumaLogo';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { KUMA_PACKAGES, PackageTierId } from '@/lib/packages';
import { useSession } from '@/lib/auth-client';
import { KumaGuestCheckout } from '@/components/create/KumaGuestCheckout';

const STEP_ORDER = [
  { key: 'category', path: '/create', label: 'Kategori' },
  { key: 'name', path: '/create/name', label: 'Nama & Link' },
  { key: 'preset', path: '/create/preset', label: 'Preset Film' },
  { key: 'reveal', path: '/create/reveal', label: 'Waktu Buka' },
  { key: 'card', path: '/create/card', label: 'Kartu Meja' },
  { key: 'frame', path: '/create/frame', label: 'Bingkai Foto' },
  { key: 'visibility', path: '/create/visibility', label: 'Privasi Tamu' },
  { key: 'likes', path: '/create/likes', label: 'Apresiasi' },
  { key: 'dates', path: '/create/dates', label: 'Tanggal Acara' },
  { key: 'guests', path: '/create/guests', label: 'Kapasitas' },
  { key: 'checkout', path: '/create/checkout', label: 'Checkout' },
] as const;

export type TableCardTemplateId =
  | 'editorial_arch'
  | 'terracotta_linen'
  | 'minimal_ticket'
  | 'botanical_sage'
  | 'classic_news'
  | 'noir_gold'
  | 'polaroid_card'
  | 'sunburst_retro'
  | 'romantic_serif'
  | 'modern_split'
  | 'velvet_maroon'
  | 'bauhaus_grid';

export type FrameThemeId =
  | 'none'
  | 'paper'
  | 'polaroid'
  | 'terracotta'
  | 'strip35'
  | 'postcard'
  | 'noir';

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
  tableCardTheme: TableCardTemplateId;
  frameTheme: FrameThemeId;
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
  tableCardMessage: 'Pindai QR untuk memotret 24 ekspose analog. Semua foto terkumpul di Galeri Kuma.',
  tableCardTheme: 'editorial_arch',
  frameTheme: 'paper',
  guestGalleryMode: 'all_photos',
  allowLikes: true,
  eventDate: new Date().toISOString().slice(0, 10),
  selectedTier: 'pax_50',
};

const STORAGE_KEY = 'kuma_create_wizard_v2';

const SAMPLE_PHOTOS = {
  main: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85',
  candid1: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=700&q=85',
  candid2: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=700&q=85',
  candid3: 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=700&q=85',
};

const CATEGORY_CARDS = [
  {
    id: 'wedding',
    title: 'Pernikahan & Resepsi',
    sub: 'Akad, Resepsi & Intimate Dinner',
    tag: 'THE WEDDING OF',
    sampleCouple: 'Raka & Nadya',
    imageUrl:
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'engagement',
    title: 'Lamaran & Sangjit',
    sub: 'Pertunangan & Keluarga Inti',
    tag: 'ENGAGEMENT DAY',
    sampleCouple: 'Dimas & Alya',
    imageUrl:
      'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'birthday',
    title: 'Ulang Tahun & Perayaan',
    sub: 'Birthday Dinner, Sweet 17 & Sahabat',
    tag: 'BIRTHDAY CELEBRATION',
    sampleCouple: '24th Chapter · Clara',
    imageUrl:
      'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'graduation',
    title: 'Wisuda & Reuni',
    sub: 'Graduation, Komunitas & Kebersamaan',
    tag: 'GRADUATION DAY',
    sampleCouple: 'Class of 2026',
    imageUrl:
      'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'corporate',
    title: 'Acara Perusahaan',
    sub: 'Brand Launch, Gathering & Outing',
    tag: 'SPECIAL GATHERING',
    sampleCouple: 'Annual Gathering',
    imageUrl:
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=700&q=80',
  },
];

// Preset warna terinspirasi simulasi film kamera Fujifilm
const PRESET_OPTIONS = [
  {
    id: '',
    name: 'Bebas Pilih Tamu (Semua Film)',
    desc: 'Tamu bebas mengganti simulasi film sendiri langsung dari layar kamera.',
    filterCss: 'contrast(1.04) saturate(1.06)',
    filmCode: 'MULTI-SIM',
    badge: 'FLEKSIBEL',
  },
  {
    id: 'classic_chrome',
    name: 'Classic Chrome',
    desc: 'Warna lembut bernuansa dokumenter dengan bayangan dalam dan highlight tenang.',
    filterCss: 'contrast(1.12) saturate(0.84) sepia(0.12) brightness(0.99)',
    filmCode: 'CHROME',
    badge: 'POPULER',
  },
  {
    id: 'classic_neg',
    name: 'Classic Neg',
    desc: 'Karakter film negatif klasik dengan kontras tegas dan rona hangat nostalgia.',
    filterCss: 'contrast(1.18) saturate(0.95) sepia(0.16) hue-rotate(-4deg)',
    filmCode: 'CLASSIC NEG',
    badge: 'VINTAGE',
  },
  {
    id: 'provia',
    name: 'Provia / Standard',
    desc: 'Reproduksi warna jernih dan natural sesuai suasana asli di lokasi acara.',
    filterCss: 'contrast(1.03) saturate(1.05) brightness(1.01)',
    filmCode: 'PROVIA',
    badge: 'NATURAL',
  },
  {
    id: 'velvia',
    name: 'Velvia / Vivid',
    desc: 'Warna bunga, dekorasi, dan cahaya sore tampil lebih kaya serta bersemangat.',
    filterCss: 'contrast(1.1) saturate(1.28) brightness(1.01)',
    filmCode: 'VELVIA',
    badge: 'CERAH',
  },
  {
    id: 'nostalgic_neg',
    name: 'Nostalgic Neg',
    desc: 'Sentuhan amber keemasan yang membuat momen intim terasa hangat dan puitis.',
    filterCss: 'sepia(0.24) saturate(1.14) contrast(1.05) brightness(1.02)',
    filmCode: 'NOSTALGIC',
    badge: 'HANGAT',
  },
  {
    id: 'acros',
    name: 'Acros Monochrome',
    desc: 'Hitam-putih artistik dengan gradasi halus dan detail ekspresi wajah yang kuat.',
    filterCss: 'grayscale(1) contrast(1.22) brightness(1.01)',
    filmCode: 'ACROS B&W',
    badge: 'KLASIK',
  },
];

// 12 Template Desain Kartu Meja QR Siap Cetak
const TABLE_CARD_TEMPLATES: {
  id: TableCardTemplateId;
  name: string;
  vibe: string;
  cardClass: string;
  innerClass: string;
  tagClass: string;
  titleClass: string;
  bodyClass: string;
  qrDark: boolean;
  archTop?: boolean;
}[] = [
  {
    id: 'editorial_arch',
    name: 'Editorial Arch',
    vibe: 'Krem & Lengkungan Klasik',
    cardClass: 'bg-[#F7F4EF] text-[#1C1B19] border-[#E2D8CA]',
    innerClass: 'border border-[#AD5D4E]/30 rounded-t-[90px] rounded-b-2xl',
    tagClass: 'text-[#AD5D4E]',
    titleClass: 'font-serif text-2xl',
    bodyClass: 'text-[#57534E]',
    qrDark: true,
    archTop: true,
  },
  {
    id: 'terracotta_linen',
    name: 'Terracotta Linen',
    vibe: 'Hangat & Ikonik kuma.',
    cardClass: 'bg-[#AD5D4E] text-[#FAF7F2] border-[#964D3F]',
    innerClass: 'border border-white/30 rounded-2xl',
    tagClass: 'text-[#FCE7DF]',
    titleClass: 'font-serif text-2xl',
    bodyClass: 'text-white/90',
    qrDark: false,
  },
  {
    id: 'minimal_ticket',
    name: 'Cinema Roll Ticket',
    vibe: 'Tiket Kamera 35mm',
    cardClass: 'bg-[#EFECE6] text-[#1C1B19] border-[#D5CEC2]',
    innerClass: 'border-2 border-dashed border-[#1C1B19]/35 rounded-xl',
    tagClass: 'text-[#1C1B19]',
    titleClass: 'font-mono font-bold text-xl uppercase tracking-tight',
    bodyClass: 'text-[#57534E]',
    qrDark: true,
  },
  {
    id: 'botanical_sage',
    name: 'Botanical Sage',
    vibe: 'Garden & Outdoor',
    cardClass: 'bg-[#E6ECE5] text-[#223026] border-[#C5D1C3]',
    innerClass: 'border border-[#4A6350]/30 rounded-2xl',
    tagClass: 'text-[#4A6350]',
    titleClass: 'font-serif italic text-2xl',
    bodyClass: 'text-[#3F5244]',
    qrDark: true,
  },
  {
    id: 'classic_news',
    name: 'Wedding Gazette',
    vibe: 'Gaya Koran Editorial',
    cardClass: 'bg-[#F5F2EB] text-[#181818] border-[#181818]',
    innerClass: 'border-y-2 border-[#181818] rounded-none',
    tagClass: 'text-[#181818] border-b border-[#181818] pb-1',
    titleClass: 'font-serif font-bold text-2xl',
    bodyClass: 'text-[#44403C]',
    qrDark: true,
  },
  {
    id: 'noir_gold',
    name: 'Noir & Champagne',
    vibe: 'Evening Gala & Resepsi Malam',
    cardClass: 'bg-[#191816] text-[#F7F4EF] border-[#38342E]',
    innerClass: 'border border-[#D6B88D]/45 rounded-2xl',
    tagClass: 'text-[#E3C89E]',
    titleClass: 'font-serif text-2xl text-[#FAF7F2]',
    bodyClass: 'text-[#D6D3D1]',
    qrDark: false,
  },
  {
    id: 'polaroid_card',
    name: 'Instant Frame',
    vibe: 'Putih Bersih Minimalis',
    cardClass: 'bg-white text-[#1C1B19] border-[#E7E5E4]',
    innerClass: 'border border-[#E7E5E4] rounded-xl shadow-xs',
    tagClass: 'text-[#AD5D4E]',
    titleClass: 'font-sans font-extrabold text-xl tracking-tight',
    bodyClass: 'text-[#57534E]',
    qrDark: true,
  },
  {
    id: 'sunburst_retro',
    name: 'Warm Amber',
    vibe: 'Senja & Intimate Party',
    cardClass: 'bg-[#F3E1CC] text-[#3B2618] border-[#DFC3A2]',
    innerClass: 'border border-[#9C522B]/30 rounded-[26px]',
    tagClass: 'text-[#9C522B]',
    titleClass: 'font-serif text-2xl',
    bodyClass: 'text-[#5C402D]',
    qrDark: true,
  },
  {
    id: 'romantic_serif',
    name: 'Ivory Monogram',
    vibe: 'Sakral & Timeless',
    cardClass: 'bg-[#FAF8F5] text-[#292524] border-[#E7E0D6]',
    innerClass: 'border-double border-4 border-[#C7B9A5] rounded-2xl',
    tagClass: 'text-[#78716C]',
    titleClass: 'font-serif italic text-2xl',
    bodyClass: 'text-[#57534E]',
    qrDark: true,
  },
  {
    id: 'modern_split',
    name: 'Studio Bold',
    vibe: 'Gen-Z & Kontemporer',
    cardClass: 'bg-[#F7F4EF] text-[#1C1B19] border-[#1C1B19]',
    innerClass: 'border-2 border-[#1C1B19] rounded-2xl',
    tagClass: 'bg-[#AD5D4E] text-white px-2.5 py-0.5 rounded-full inline-block',
    titleClass: 'font-sans font-extrabold text-xl',
    bodyClass: 'text-[#44403C]',
    qrDark: true,
  },
  {
    id: 'velvet_maroon',
    name: 'Deep Burgundy',
    vibe: 'Mewah & Dramatis',
    cardClass: 'bg-[#5A2328] text-[#FAF5F0] border-[#45191D]',
    innerClass: 'border border-[#E8C5B0]/35 rounded-2xl',
    tagClass: 'text-[#F2D3C2]',
    titleClass: 'font-serif text-2xl',
    bodyClass: 'text-[#F5E9E2]/85',
    qrDark: false,
  },
  {
    id: 'bauhaus_grid',
    name: 'Art Gallery',
    vibe: 'Pameran & Acara Kreatif',
    cardClass: 'bg-[#ECEAE4] text-[#18181B] border-[#D4D0C8]',
    innerClass: 'border border-[#18181B]/25 rounded-none',
    tagClass: 'text-[#AD5D4E]',
    titleClass: 'font-sans font-extrabold text-xl tracking-tight',
    bodyClass: 'text-[#52525B]',
    qrDark: true,
  },
];

// 7 Gaya Bingkai Hasil Foto (termasuk Tanpa Bingkai / Full Frame)
const FRAME_OPTIONS: {
  id: FrameThemeId;
  title: string;
  desc: string;
  swatch: string;
  badge?: string;
}[] = [
  {
    id: 'none',
    title: 'Tanpa Bingkai (Full Frame)',
    desc: 'Foto tampil penuh dari ujung ke ujung tanpa tepian—bersih & modern.',
    swatch: 'bg-gradient-to-br from-[#D6CFC5] to-[#A8A29E] border-[#8C857B]',
    badge: 'BERSIH',
  },
  {
    id: 'paper',
    title: 'Warm Paper',
    desc: 'Bingkai kertas krem hangat #F7F4EF dengan stempel tanggal analog.',
    swatch: 'bg-[#F7F4EF] border-[#D6CEC2]',
    badge: 'FAVORIT',
  },
  {
    id: 'polaroid',
    title: 'Classic Instant Polaroid',
    desc: 'Tepian putih tebal di bagian bawah untuk ruang judul acara & tanggal.',
    swatch: 'bg-white border-[#D6D3D1]',
  },
  {
    id: 'terracotta',
    title: 'Terracotta Signature',
    desc: 'Bingkai merah bata hangat #AD5D4E khas karakter kuma.',
    swatch: 'bg-[#AD5D4E] border-[#964D3F]',
  },
  {
    id: 'strip35',
    title: '35mm Film Negative',
    desc: 'Bingkai gelap lengkap dengan lubang sprocket klise film 35mm.',
    swatch: 'bg-[#1C1B19] border-[#1C1B19]',
  },
  {
    id: 'postcard',
    title: 'Editorial Postcard',
    desc: 'Garis bingkai tipis ala kartu pos galeri seni Eropa.',
    swatch: 'bg-[#EFECE6] border-[#AD5D4E]',
  },
  {
    id: 'noir',
    title: 'Gallery Matte Black',
    desc: 'Bingkai hitam doff elegan yang membuat warna foto lebih menonjol.',
    swatch: 'bg-[#262421] border-[#3F3B36]',
  },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

function DecorativeQrMatrix({ dark = true }: { dark?: boolean }) {
  const pattern = [
    1, 1, 1, 0, 1, 1, 1,
    1, 0, 1, 1, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
    0, 1, 0, 1, 0, 1, 0,
    1, 1, 1, 1, 1, 1, 1,
    1, 0, 1, 0, 1, 0, 1,
    1, 1, 1, 0, 1, 1, 1,
  ];
  return (
    <div className="grid grid-cols-7 gap-1 w-24 h-24 mx-auto">
      {pattern.map((cell, idx) => (
        <span
          key={idx}
          className={`rounded-[2px] ${
            cell
              ? dark
                ? 'bg-[#1C1B19]'
                : 'bg-[#F7F4EF]'
              : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

function KumaCreateWizardContent() {
  const params = useParams<{ step?: string[] }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: sessionData } = useSession();

  const stepSlug = params?.step?.[0] || 'category';
  const currentStepIndex = Math.max(
    0,
    STEP_ORDER.findIndex((s) => s.key === stepSlug)
  );
  const currentStep = STEP_ORDER[currentStepIndex] || STEP_ORDER[0];

  const [form, setForm] = useState<WizardState>(DEFAULT_WIZARD_STATE);
  const [slugTouched, setSlugTouched] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = useState<'trial' | 'paid' | null>(null);
  const [sampleLikes, setSampleLikes] = useState([
    { id: 1, author: 'Nadya', count: 24, liked: true, img: SAMPLE_PHOTOS.candid1 },
    { id: 2, author: 'Bima', count: 19, liked: false, img: SAMPLE_PHOTOS.candid2 },
    { id: 3, author: 'Salsa', count: 31, liked: true, img: SAMPLE_PHOTOS.candid3 },
  ]);
  const [qrisModal, setQrisModal] = useState<{
    orderId: string;
    packageName: string;
    amount: number;
    qrImageUrl: string | null;
    slug: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : {};
      const queryTier = searchParams.get('tier') as PackageTierId | null;
      const validQueryTier =
        queryTier && KUMA_PACKAGES.some((p) => p.id === queryTier && p.id !== 'trial_5')
          ? queryTier
          : null;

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

  const activeCardTemplate =
    TABLE_CARD_TEMPLATES.find((t) => t.id === form.tableCardTheme) || TABLE_CARD_TEMPLATES[0];

  const activeFrameObj =
    FRAME_OPTIONS.find((f) => f.id === form.frameTheme) || FRAME_OPTIONS[1];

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
          selectedTier: mode === 'trial' ? 'trial_5' : form.selectedTier,
        }),
      });

      const createJson = await createRes.json();
      if (!createRes.ok || !createJson.ok) {
        setErrorMsg(createJson.error || 'Gagal membuat acara.');
        setSubmittingMode(null);
        return;
      }

      const createdSlug: string = createJson.event.slug;
      localStorage.removeItem(STORAGE_KEY);

      if (mode === 'trial') {
        router.push(`/dashboard/${createdSlug}`);
        return;
      }

      const payRes = await fetch('/api/payments/create-qris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: createJson.event.id,
          packageTier: form.selectedTier,
        }),
      });

      const payJson = await payRes.json();
      if (!payRes.ok || !payJson.ok) {
        router.push(`/dashboard/${createdSlug}`);
        return;
      }

      setQrisModal({
        orderId: payJson.orderId,
        packageName: payJson.packageName,
        amount: payJson.amount,
        qrImageUrl: payJson.qrImageUrl,
        slug: createdSlug,
      });
      setSubmittingMode(null);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan. Periksa koneksi internetmu.');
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
          tableCardTheme: form.tableCardTheme === 'terracotta_linen' ? 'terracotta' : 'cream',
          frameTheme:
            form.frameTheme === 'terracotta'
              ? 'terracotta'
              : form.frameTheme === 'strip35'
              ? 'strip35'
              : 'paper',
          guestGalleryMode: form.guestGalleryMode,
          eventDate: form.eventDate,
          selectedTier: form.selectedTier,
        }}
        sessionEmail={sessionData?.user?.email}
        onUpdateTier={(tier) => setForm((prev) => ({ ...prev, selectedTier: tier }))}
        onUpdateEmail={(email) => setForm((prev) => ({ ...prev, email }))}
        onBack={() => goToStep(STEP_ORDER.length - 2)}
      />
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#F7F4EF] via-[#FAF7F3] to-[#F3ECE3] text-[#1C1B19] flex flex-col">
      {/* Header Wizard */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-xl border-b border-[#E6DDD2]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center group">
            <KumaLogo className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-[1.03]" />
          </Link>

          {/* Indikator Step Pills */}
          <div className="hidden sm:flex items-center gap-1.5">
            {STEP_ORDER.map((st, idx) => (
              <span
                key={st.key}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentStepIndex
                    ? 'w-6 bg-[#AD5D4E]'
                    : idx < currentStepIndex
                    ? 'w-2.5 bg-[#1C1B19]'
                    : 'w-2 bg-[#DFD9CE]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[#57534E] font-semibold">
              {currentStepIndex + 1} / {STEP_ORDER.length}
            </span>
            <Link
              href="/"
              className="text-xs font-medium text-[#57534E] hover:text-[#1C1B19] px-2 py-1"
            >
              Tutup
            </Link>
          </div>
        </div>
        <div className="w-full h-1 bg-[#EFECE6]">
          <div
            className="h-full bg-[#AD5D4E] transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Konten Langkah */}
      <div
        key={currentStep.key}
        className="animate-kuma-step flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-12"
      >
        {errorMsg && (
          <div className="mb-6 bg-[#AD5D4E]/10 border border-[#AD5D4E] text-[#AD5D4E] text-xs font-semibold px-4 py-3 rounded-2xl">
            {errorMsg}
          </div>
        )}

        {/* LANGKAH 1: KATEGORI ACARA (/create) */}
        {currentStep.key === 'category' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                01 · JENIS MOMEN
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Momen apa yang akan dirayakan?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Pilih jenis acaramu agar format kartu meja QR dan suasana Galeri Kuma langsung menyesuaikan.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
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
                    className={`group text-left rounded-[26px] overflow-hidden transition-all duration-300 cursor-pointer flex flex-col border ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/35 shadow-[0_20px_40px_-15px_rgba(173,93,78,0.3)] -translate-y-0.5'
                        : 'bg-white/80 backdrop-blur-md text-[#1C1B19] border-[#E5DDD1] hover:border-[#AD5D4E]/50 hover:-translate-y-0.5 shadow-xs'
                    }`}
                  >
                    <div className="relative h-36 sm:h-40 w-full overflow-hidden">
                      <img
                        src={cat.imageUrl}
                        alt={cat.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                        <span className="font-mono text-[9px] font-bold tracking-wider px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-white border border-white/25">
                          {cat.tag}
                        </span>
                        {active && (
                          <span className="w-6 h-6 rounded-full bg-[#AD5D4E] text-white text-xs flex items-center justify-center font-bold shadow-md">
                            ✓
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-3 left-3.5 right-3.5">
                        <p className="font-serif italic text-lg text-white leading-tight drop-shadow-xs">
                          {cat.sampleCouple}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-center">
                      <p className="font-bold text-sm sm:text-base tracking-tight">
                        {cat.title}
                      </p>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          active ? 'text-[#D6CFC5]' : 'text-[#6B665E]'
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
        {currentStep.key === 'name' && (() => {
          const selectedCat =
            CATEGORY_CARDS.find((c) => c.id === form.eventCategory) || CATEGORY_CARDS[0];
          const previewSlug = slugify(form.slug || form.title) || 'nama-acara';
          return (
            <div className="space-y-7">
              <div className="max-w-xl space-y-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                  02 · IDENTITAS ACARA
                </span>
                <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                  Beri nama acara &amp; tautan kamera
                </h1>
                <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  Tautan ini menjadi alamat ruang kamera yang langsung terbuka saat tamu memindai QR Code.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 rounded-[28px] bg-white/80 backdrop-blur-xl border border-[#E6DDD2] p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.12)]">
                  <div className="space-y-5">
                    <div>
                      <label className="text-xs font-bold tracking-wide text-[#1C1B19] block mb-2">
                        Nama Acara atau Pasangan
                      </label>
                      <input
                        type="text"
                        placeholder="Contoh: Daffa dan Hani"
                        value={form.title}
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            title: nextTitle,
                            slug: slugTouched ? prev.slug : slugify(nextTitle),
                          }));
                        }}
                        className="w-full px-4 py-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD1] focus:border-[#AD5D4E] focus:bg-white text-sm font-semibold text-[#1C1B19] outline-none transition"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-bold tracking-wide text-[#1C1B19]">
                          Tautan Kamera Tamu
                        </label>
                        <span className="font-mono text-[10px] text-[#8C857B]">
                          Dapat diubah kapan saja
                        </span>
                      </div>
                      <div className="flex items-center bg-[#FAF7F2] border border-[#E5DDD1] focus-within:border-[#AD5D4E] focus-within:bg-white rounded-2xl px-4 py-3.5 transition">
                        <span className="font-mono text-xs text-[#8C857B] shrink-0 select-none">
                          kuma.id/e/
                        </span>
                        <input
                          type="text"
                          placeholder="daffahani"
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

                  <p className="text-[11px] text-[#78716C] pt-4 border-t border-[#EDE6DC]">
                    Pengaturanmu tersimpan otomatis—akun host baru disiapkan di langkah terakhir saat selesai.
                  </p>
                </div>

                <div className="lg:col-span-5 relative rounded-[28px] overflow-hidden p-6 sm:p-7 flex flex-col justify-between min-h-[290px] border border-[#AD5D4E]/25 shadow-[0_24px_50px_-16px_rgba(36,35,30,0.28)]">
                  <img
                    src={selectedCat.imageUrl}
                    alt={selectedCat.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#191715] via-[#191715]/70 to-[#191715]/35" />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 font-mono text-[10px] text-white uppercase tracking-widest font-semibold">
                      PRATINJAU KAMERA TAMU
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  </div>

                  <div className="relative z-10 my-5 rounded-2xl bg-white/12 backdrop-blur-xl border border-white/25 p-5 space-y-3.5 text-white">
                    <div className="flex items-center justify-between text-[10px] font-mono text-white/80">
                      <span className="font-bold text-white">kuma.</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#AD5D4E] text-white font-semibold">
                        24 / 24 EXP
                      </span>
                    </div>

                    <div className="space-y-1 pt-0.5">
                      <p className="font-mono text-[9px] uppercase tracking-widest text-[#F5DFD6]">
                        {form.tableCardLabel || selectedCat.tag}
                      </p>
                      <p className="font-serif text-2xl sm:text-[26px] text-white leading-snug break-words">
                        {form.title.trim() || selectedCat.sampleCouple}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/15 flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[#F5DFD6] truncate">
                        kuma.id/e/{previewSlug}
                      </span>
                      <span className="text-[10px] text-white/70 shrink-0 ml-2">
                        35mm
                      </span>
                    </div>
                  </div>

                  <p className="relative z-10 text-[11px] text-white/75 leading-relaxed">
                    Tampilan layar pembuka yang langsung dilihat tamu saat memindai QR Code.
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* LANGKAH 3: SIMULASI FILM FUJIFILM DENGAN FOTO REAL-TIME (/create/preset) */}
        {currentStep.key === 'preset' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                03 · SIMULASI FILM
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Pilih karakter warna hasil foto
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Ketuk salah satu simulasi film di bawah untuk melihat langsung perubahan warna pada foto contoh.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Pratinjau Foto Real-Time (Muncul di atas pada HP agar langsung kelihatan) */}
              <div className="order-1 lg:order-2 lg:col-span-5 lg:sticky lg:top-24 bg-white/85 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-4 sm:p-5 space-y-3 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.16)]">
                <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#1C1B19]">
                  <img
                    src={SAMPLE_PHOTOS.main}
                    alt={activePresetObj.name}
                    style={{ filter: activePresetObj.filterCss }}
                    className="w-full h-full object-cover transition-all duration-500"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 text-white flex items-end justify-between">
                    <div>
                      <p className="font-mono text-[10px] tracking-widest text-[#F5DFD6]">
                        {activePresetObj.filmCode}
                      </p>
                      <p className="font-serif text-lg leading-tight mt-0.5">
                        {activePresetObj.name}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md">
                      18 / 24 EXP
                    </span>
                  </div>
                </div>
              </div>

              {/* Daftar Pilihan Simulasi Film */}
              <div className="order-2 lg:order-1 lg:col-span-7 space-y-2.5">
                {PRESET_OPTIONS.map((p) => {
                  const active = form.lockedPreset === p.id;
                  return (
                    <button
                      key={p.id || 'free'}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, lockedPreset: p.id }))}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3.5 ${
                        active
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30 shadow-md'
                          : 'bg-white/80 backdrop-blur-xl text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                      }`}
                    >
                      {/* Mini Swatch Foto */}
                      <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-black/10">
                        <img
                          src={SAMPLE_PHOTOS.main}
                          alt=""
                          style={{ filter: p.filterCss }}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-sm truncate">{p.name}</p>
                          <span
                            className={`font-mono text-[9px] px-2 py-0.5 rounded-full shrink-0 font-bold ${
                              active
                                ? 'bg-[#AD5D4E] text-white'
                                : 'bg-[#AD5D4E]/12 text-[#AD5D4E]'
                            }`}
                          >
                            {p.badge}
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-1 leading-relaxed ${
                            active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                          }`}
                        >
                          {p.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 4: WAKTU BUKA GALERI KUMA (/create/reveal) */}
        {currentStep.key === 'reveal' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                04 · KONTROL GALERI KUMA
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Kapan hasil foto boleh dibuka?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Ciptakan rasa penasaran menunggu cuci cetak roll film—atau biarkan langsung terbuka seketika.
              </p>
            </div>

            <div className="space-y-3 max-w-3xl">
              {[
                {
                  id: 'live',
                  badge: 'INSTAN',
                  title: 'Langsung Muncul (Live Reveal)',
                  desc: 'Begitu tamu memotret, hasilnya langsung tersimpan dan bisa dilihat di Galeri Kuma.',
                },
                {
                  id: 'scheduled',
                  badge: 'CUCI CETAK',
                  title: 'Buka Otomatis Sesuai Jadwal (Countdown)',
                  desc: 'Galeri terkunci rapat selama acara dan terbuka serentak di jam yang kamu tentukan.',
                },
                {
                  id: 'locked',
                  badge: 'EKSKLUSIF HOST',
                  title: 'Kunci Sampai Kamu Buka Sendiri',
                  desc: 'Semua foto tersimpan rahasia di Galeri Kuma sampai kamu menekan tombol buka di Dashboard.',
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
                    className={`w-full text-left p-5 rounded-2xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30 shadow-md'
                        : 'bg-white/80 backdrop-blur-xl text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm sm:text-base">{opt.title}</p>
                      <span className="font-mono text-[9px] px-2.5 py-0.5 rounded-full bg-[#AD5D4E] text-white font-bold">
                        {opt.badge}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-1.5 leading-relaxed ${
                        active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}

              {form.revealMode === 'scheduled' && (
                <div className="bg-white/85 backdrop-blur-xl border border-[#AD5D4E]/40 rounded-2xl p-5 space-y-2">
                  <label className="text-xs font-bold block text-[#1C1B19]">
                    Pilih Tanggal &amp; Jam Galeri Kuma Terbuka
                  </label>
                  <input
                    type="datetime-local"
                    value={form.revealAt}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, revealAt: e.target.value }))
                    }
                    className="w-full sm:w-auto px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] focus:border-[#AD5D4E] text-xs font-mono outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* LANGKAH 5: 12 TEMPLATE KARTU MEJA QR (/create/card) */}
        {currentStep.key === 'card' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                05 · KARTU MEJA QR SIAP CETAK
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Pilih desain kartu meja acaramu
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Tersedia 12 gaya desain siap unduh &amp; cetak ukuran A6 untuk diletakkan di meja tamu.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Pratinjau Kartu Meja A6 */}
              <div className="order-1 lg:order-2 lg:col-span-5 lg:sticky lg:top-24 flex flex-col items-center bg-white/75 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-6 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.14)]">
                <div className="w-full max-w-[285px]">
                  <div
                    className={`rounded-[28px] p-5 text-center shadow-2xl border-2 transition-all duration-300 ${activeCardTemplate.cardClass}`}
                  >
                    <div className={`p-5 space-y-3.5 ${activeCardTemplate.innerClass}`}>
                      <p
                        className={`font-mono text-[10px] tracking-[0.2em] font-bold uppercase ${activeCardTemplate.tagClass}`}
                      >
                        {form.tableCardLabel || 'MEJA TAMU'}
                      </p>

                      <h3 className={`leading-snug break-words ${activeCardTemplate.titleClass}`}>
                        {form.title.trim() || 'Daffa & Hani'}
                      </h3>

                      <div
                        className={`p-3 rounded-2xl inline-block ${
                          activeCardTemplate.qrDark ? 'bg-white/90 shadow-xs' : 'bg-white/10'
                        }`}
                      >
                        <DecorativeQrMatrix dark={activeCardTemplate.qrDark} />
                      </div>

                      <p className={`text-[11px] leading-relaxed ${activeCardTemplate.bodyClass}`}>
                        {form.tableCardMessage}
                      </p>

                      <div className="pt-2 border-t border-current/15 flex items-center justify-between font-mono text-[9px] opacity-80">
                        <span>kuma.</span>
                        <span>24 EXP · GALERI KUMA</span>
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-4 font-mono text-[10px] text-[#78716C] uppercase tracking-wider">
                  TEMPLATE: {activeCardTemplate.name}
                </p>
              </div>

              {/* Pilihan 12 Template & Teks Kartu */}
              <div className="order-2 lg:order-1 lg:col-span-7 space-y-5">
                <div className="bg-white/80 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#1C1B19]">
                      12 Pilihan Template Desain
                    </label>
                    <span className="font-mono text-[10px] text-[#AD5D4E] font-bold">
                      {activeCardTemplate.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                    {TABLE_CARD_TEMPLATES.map((tpl) => {
                      const active = form.tableCardTheme === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, tableCardTheme: tpl.id }))
                          }
                          className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30'
                              : 'bg-[#FAF7F2] text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                          }`}
                        >
                          <div
                            className={`h-8 w-full rounded-lg mb-2 border ${tpl.cardClass}`}
                          />
                          <p className="font-bold text-xs truncate">{tpl.name}</p>
                          <p
                            className={`text-[10px] truncate mt-0.5 ${
                              active ? 'text-[#D6CFC5]' : 'text-[#78716C]'
                            }`}
                          >
                            {tpl.vibe}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white/80 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-5 sm:p-6 space-y-4">
                  <div>
                    <label className="text-xs font-bold block mb-1.5">
                      Judul Kecil di Atas Kartu
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={form.tableCardLabel}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, tableCardLabel: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] focus:border-[#AD5D4E] text-xs font-mono uppercase outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold block mb-1.5">
                      Catatan Singkat untuk Tamu
                    </label>
                    <textarea
                      rows={2}
                      maxLength={180}
                      value={form.tableCardMessage}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, tableCardMessage: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD2] focus:border-[#AD5D4E] text-xs outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 6: 7 GAYA BINGKAI HASIL FOTO (TERMASUK TANPA BINGKAI) (/create/frame) */}
        {currentStep.key === 'frame' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                06 · BINGKAI HASIL FOTO
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Pilih gaya bingkai foto tamu
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Bisa pilih tampilan penuh tanpa bingkai, atau bingkai cetak analog lengkap dengan tanggal acara.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Pratinjau Foto Nyata */}
              <div className="order-1 lg:order-2 lg:col-span-5 lg:sticky lg:top-24 flex flex-col items-center bg-white/80 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-6 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.14)]">
                <div
                  className={`w-64 sm:w-72 transition-all duration-300 shadow-2xl overflow-hidden ${
                    form.frameTheme === 'none'
                      ? 'p-0 rounded-2xl bg-transparent'
                      : form.frameTheme === 'polaroid'
                      ? 'p-3.5 pb-8 rounded-xl bg-white text-[#1C1B19] border border-[#E7E5E4]'
                      : form.frameTheme === 'terracotta'
                      ? 'p-3.5 pb-6 rounded-2xl bg-[#AD5D4E] text-white border border-[#964D3F]'
                      : form.frameTheme === 'strip35'
                      ? 'p-4 pb-6 rounded-2xl bg-[#181715] text-[#F7F4EF] border border-[#2E2C29]'
                      : form.frameTheme === 'postcard'
                      ? 'p-4 pb-6 rounded-xl bg-[#F4EFE6] text-[#1C1B19] border-2 border-[#AD5D4E]/40'
                      : form.frameTheme === 'noir'
                      ? 'p-3.5 pb-6 rounded-2xl bg-[#24221F] text-[#F7F4EF] border border-[#3E3A35]'
                      : 'p-3.5 pb-6 rounded-2xl bg-[#F7F4EF] text-[#1C1B19] border border-[#E2D9CC]'
                  }`}
                >
                  {form.frameTheme === 'strip35' && (
                    <div className="flex justify-between px-1 pb-2 opacity-40">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <span key={i} className="w-2.5 h-1.5 rounded-[1px] bg-white" />
                      ))}
                    </div>
                  )}

                  <div
                    className={`aspect-[4/5] overflow-hidden relative ${
                      form.frameTheme === 'none' ? 'rounded-2xl' : 'rounded-lg'
                    }`}
                  >
                    <img
                      src={SAMPLE_PHOTOS.main}
                      alt="Pratinjau Bingkai"
                      style={{ filter: activePresetObj.filterCss }}
                      className="w-full h-full object-cover"
                    />
                    {form.frameTheme === 'none' && (
                      <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md font-mono text-[10px] text-white">
                        FULL FRAME
                      </div>
                    )}
                  </div>

                  {form.frameTheme === 'strip35' && (
                    <div className="flex justify-between px-1 pt-2 opacity-40">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <span key={i} className="w-2.5 h-1.5 rounded-[1px] bg-white" />
                      ))}
                    </div>
                  )}

                  {form.frameTheme !== 'none' && (
                    <div className="pt-3 flex items-center justify-between font-mono text-[10px]">
                      <span className="font-bold">
                        {form.title.trim() || 'kuma.'}
                      </span>
                      <span className="opacity-75">13 · 12 · 26</span>
                    </div>
                  )}
                </div>

                <p className="mt-4 font-mono text-[10px] text-[#78716C] uppercase tracking-wider">
                  GAYA: {activeFrameObj.title}
                </p>
              </div>

              {/* 7 Pilihan Bingkai */}
              <div className="order-2 lg:order-1 lg:col-span-7 space-y-2.5">
                {FRAME_OPTIONS.map((fr) => {
                  const active = form.frameTheme === fr.id;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, frameTheme: fr.id }))
                      }
                      className={`w-full text-left p-4 rounded-2xl border flex items-center gap-4 transition cursor-pointer ${
                        active
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30 shadow-md'
                          : 'bg-white/80 backdrop-blur-xl text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                      }`}
                    >
                      <div className={`w-11 h-11 rounded-xl border shrink-0 ${fr.swatch}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-sm truncate">{fr.title}</p>
                          {fr.badge && (
                            <span
                              className={`font-mono text-[9px] px-2 py-0.5 rounded-full font-bold ${
                                active
                                  ? 'bg-[#AD5D4E] text-white'
                                  : 'bg-[#AD5D4E]/12 text-[#AD5D4E]'
                              }`}
                            >
                              {fr.badge}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs mt-0.5 leading-relaxed ${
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
            </div>
          </div>
        )}

        {/* LANGKAH 7: PRIVASI GALERI TAMU DENGAN PRATINJAU LAYAR HP (/create/visibility) */}
        {currentStep.key === 'visibility' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                07 · PRIVASI GALERI KUMA
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Tamu boleh lihat foto tamu lain nggak?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Tenang, kamu sebagai tuan rumah tetap bisa lihat dan unduh semua foto dari seluruh tamu.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3.5">
                {[
                  {
                    id: 'all_photos',
                    badge: 'SERU BARENG',
                    title: 'Galeri Bareng (Semua Tamu Saling Liat)',
                    desc: 'Setiap tamu bisa ikutan liat keseruan foto dari sudut pandang tamu lain di Galeri Kuma—berasa album rame-rame.',
                  },
                  {
                    id: 'own_only',
                    badge: 'LEBIH PRIVATE',
                    title: 'Mode Rahasia (Cuma Liat Jepretan Sendiri)',
                    desc: 'Tamu cuma bisa ngeliat 24 foto hasil jepretannya sendiri. Cocok buat acara yang lebih intim & menjaga privasi.',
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
                      className={`w-full text-left p-5 rounded-2xl border transition cursor-pointer ${
                        active
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30 shadow-md'
                          : 'bg-white/80 backdrop-blur-xl text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-sm sm:text-base">{vis.title}</p>
                        <span className="font-mono text-[9px] px-2.5 py-0.5 rounded-full bg-[#AD5D4E] text-white font-bold shrink-0">
                          {vis.badge}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1.5 leading-relaxed ${
                          active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                        }`}
                      >
                        {vis.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Pratinjau Layar HP Tamu */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-64 rounded-[32px] bg-[#1C1B19] p-3.5 text-[#F7F4EF] shadow-2xl border border-white/15 space-y-3">
                  <div className="flex items-center justify-between px-1 text-[10px] font-mono text-[#A8A29E]">
                    <span>LAYAR HP TAMU</span>
                    <span className="text-[#F5DFD6]">
                      {form.guestGalleryMode === 'all_photos' ? '148 Foto' : '24 Foto'}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#F7F4EF] text-[#1C1B19] p-3 space-y-2.5">
                    <p className="text-[11px] font-bold">
                      {form.guestGalleryMode === 'all_photos'
                        ? 'Galeri Kuma · Semua Tamu'
                        : 'Roll Kamera Kamu'}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { src: SAMPLE_PHOTOS.candid1, mine: true },
                        { src: SAMPLE_PHOTOS.candid2, mine: false },
                        { src: SAMPLE_PHOTOS.candid3, mine: false },
                        { src: SAMPLE_PHOTOS.main, mine: true },
                        { src: SAMPLE_PHOTOS.candid1, mine: false },
                        { src: SAMPLE_PHOTOS.candid2, mine: false },
                      ].map((item, idx) => {
                        const visible =
                          form.guestGalleryMode === 'all_photos' || item.mine;
                        return (
                          <div
                            key={idx}
                            className="aspect-square rounded-lg overflow-hidden bg-[#E6DDD2] relative"
                          >
                            {visible ? (
                              <img
                                src={item.src}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-[#8C857B]">
                                🔒
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-[#57534E] leading-snug">
                      {form.guestGalleryMode === 'all_photos'
                        ? 'Tamu bisa melihat & menikmati foto dari tamu lainnya.'
                        : 'Foto tamu lain tersembunyi—hanya terlihat olehmu (Host).'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 8: FITUR APRESIASI / LIKE DENGAN GALERI INTERAKTIF (/create/likes) */}
        {currentStep.key === 'likes' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                08 · APRESIASI MOMEN FAVORIT
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Bolehkan tamu kasih &ldquo;Suka&rdquo; di foto?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Tamu bisa tap tombol hati di foto yang mereka suka—gampang banget buat nyari foto paling favorit pas acara selesai.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 space-y-3">
                {[
                  {
                    val: true,
                    badge: 'DIREKOMENDASIKAN',
                    title: 'Nyalakan Tombol Suka (♥)',
                    desc: 'Tamu bisa kasih apresiasi hati ke foto-foto seru di Galeri Kuma.',
                  },
                  {
                    val: false,
                    badge: 'MINIMALIS',
                    title: 'Matikan Tombol Suka',
                    desc: 'Galeri tampil polos tanpa tombol hati atau jumlah like.',
                  },
                ].map((lk) => {
                  const active = form.allowLikes === lk.val;
                  return (
                    <button
                      key={String(lk.val)}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, allowLikes: lk.val }))}
                      className={`w-full text-left p-5 rounded-2xl border transition cursor-pointer ${
                        active
                          ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/30 shadow-md'
                          : 'bg-white/80 backdrop-blur-xl text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-sm sm:text-base">{lk.title}</p>
                        <span className="font-mono text-[9px] px-2.5 py-0.5 rounded-full bg-[#AD5D4E] text-white font-bold">
                          {lk.badge}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1.5 leading-relaxed ${
                          active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                        }`}
                      >
                        {lk.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Pratinjau Galeri Interaktif: Klik ♥ pada Foto */}
              <div className="lg:col-span-6 bg-white/85 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-5 space-y-3 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.14)]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#AD5D4E] font-bold">
                    CONTOH TAMPILAN DI GALERI KUMA
                  </span>
                  <span className="text-[11px] text-[#78716C]">
                    {form.allowLikes ? 'Coba ketuk ♥ di foto' : 'Mode tanpa tombol suka'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {sampleLikes.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#E6DDD2] flex flex-col"
                    >
                      <div className="aspect-[4/5] relative overflow-hidden">
                        <img
                          src={item.img}
                          alt={item.author}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2 flex items-center justify-between gap-1">
                        <span className="text-[10px] font-semibold text-[#57534E] truncate">
                          @{item.author.toLowerCase()}
                        </span>
                        {form.allowLikes && (
                          <button
                            type="button"
                            onClick={() =>
                              setSampleLikes((prev) =>
                                prev.map((p) =>
                                  p.id === item.id
                                    ? {
                                        ...p,
                                        liked: !p.liked,
                                        count: p.liked ? p.count - 1 : p.count + 1,
                                      }
                                    : p
                                )
                              )
                            }
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                              item.liked
                                ? 'bg-[#AD5D4E] text-white'
                                : 'bg-[#EFECE6] text-[#1C1B19]'
                            }`}
                          >
                            {item.liked ? '♥' : '♡'} {item.count}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 9: TANGGAL ACARA DENGAN PENJELASAN FUNGSI (/create/dates) */}
        {currentStep.key === 'dates' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                09 · HARI H ACARA
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Kapan acaramu berlangsung?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Tanggal ini dipakai untuk stempel tanggal pada bingkai foto tamu dan memastikan masa aktif Galeri Kuma baru dihitung setelah hari-H selesai.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 bg-white/85 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-6 sm:p-8 space-y-5 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.12)]">
                <div>
                  <label className="text-xs font-bold block mb-2 text-[#1C1B19]">
                    Pilih Tanggal Utama Acara
                  </label>
                  <input
                    type="date"
                    value={form.eventDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, eventDate: e.target.value }))
                    }
                    className="w-full sm:w-72 px-4 py-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] focus:border-[#AD5D4E] text-sm font-mono font-bold outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DC] space-y-1">
                    <p className="font-mono text-[10px] font-bold text-[#AD5D4E]">
                      1. STEMPEL TANGGAL FOTO
                    </p>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      Tanggal hari-H tercetak manis di sudut bingkai foto analog tamu.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DC] space-y-1">
                    <p className="font-mono text-[10px] font-bold text-[#AD5D4E]">
                      2. PERLINDUNGAN MASA AKTIF
                    </p>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      Kamu bebas menyiapkan ruang jauh-jauh hari tanpa takut kuota hangus sebelum acara.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#1C1B19] text-[#F7F4EF] rounded-[28px] p-6 sm:p-7 flex flex-col justify-between space-y-4">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#F5DFD6]">
                  RINGKASAN JADWAL
                </span>
                <div>
                  <p className="text-xs text-[#A8A29E]">Hari Pelaksanaan</p>
                  <p className="font-serif text-2xl sm:text-3xl mt-1">
                    {form.eventDate
                      ? new Date(form.eventDate).toLocaleDateString('id-ID', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : 'Belum dipilih'}
                  </p>
                </div>
                <p className="text-xs text-[#D6D3D1] border-t border-white/15 pt-3 leading-relaxed">
                  Tamu sudah bisa mencoba link kamera sebelum hari-H, dan kamu bisa mereset foto uji coba kapan saja dari Dashboard.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 10: KAPASITAS TAMU (/create/guests) */}
        {currentStep.key === 'guests' && (
          <div className="space-y-7">
            <div className="max-w-xl space-y-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                10 · PERKIRAAN JUMLAH TAMU
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl leading-[1.08] text-[#1C1B19]">
                Berapa tamu yang akan memotret?
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Geser untuk memperkirakan kapasitas tamu—di tahap akhir kamu tetap bisa memilih coba gratis 5 tamu dulu.
              </p>
            </div>

            <div className="bg-white/85 backdrop-blur-xl border border-[#E6DDD2] rounded-[28px] p-6 sm:p-8 space-y-6 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.12)] max-w-3xl">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
                    {activePaidPkg.name}
                  </span>
                  <p className="font-serif text-3xl sm:text-4xl mt-1">
                    {activePaidPkg.maxGuests >= 999999
                      ? 'Unlimited Tamu'
                      : `Hingga ${activePaidPkg.maxGuests} Tamu`}
                  </p>
                  <p className="text-xs text-[#57534E] mt-1">
                    24 ekspose per tamu · Unduh Master HD + ZIP · Galeri Kuma aktif 1 tahun
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-serif text-2xl sm:text-3xl text-[#1C1B19]">
                    Rp {activePaidPkg.price.toLocaleString('id-ID')}
                  </p>
                  <p className="font-mono text-[10px] text-[#78716C]">SEKALI BAYAR</p>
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
                className="w-full accent-[#AD5D4E] cursor-pointer"
              />

              <div className="flex justify-between font-mono text-[11px] text-[#57534E] font-semibold">
                {paidPackages.map((p) => (
                  <span key={p.id}>
                    {p.maxGuests >= 999999 ? '∞' : `${p.maxGuests}`}
                  </span>
                ))}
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
              className="px-5 py-3 rounded-full bg-white/85 backdrop-blur-xl border border-[#E6DDD2] hover:border-[#AD5D4E] text-xs font-semibold transition cursor-pointer"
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
              className="px-7 py-3.5 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white shadow-[0_12px_26px_-8px_rgba(173,93,78,0.5)] text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              Lanjut →
            </button>
          )}
        </div>
      </div>

      {/* Modal QRIS */}
      {qrisModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F7F4EF] border border-[#E6DDD2] rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
              PEMBAYARAN QRIS INSTAN
            </span>
            <h2 className="font-serif text-2xl">{qrisModal.packageName}</h2>
            <p className="font-serif text-3xl text-[#1C1B19]">
              Rp {qrisModal.amount.toLocaleString('id-ID')}
            </p>

            {qrisModal.qrImageUrl ? (
              <div className="bg-white p-3 rounded-2xl border border-[#E6DDD2] inline-block">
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
              className="w-full py-3.5 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs font-bold transition"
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