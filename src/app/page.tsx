'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { KUMA_PACKAGES } from '../lib/packages';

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

interface CreatedEventResult {
  slug: string;
  title: string;
}

const EVENT_CATEGORIES = [
  { id: 'wedding', label: 'Pernikahan & Resepsi', tag: 'THE WEDDING OF' },
  { id: 'engagement', label: 'Lamaran & Sangjit', tag: 'ENGAGEMENT' },
  { id: 'birthday', label: 'Ulang Tahun & Sweet 17', tag: 'BIRTHDAY BASH' },
  { id: 'corporate', label: 'Gathering & Launching', tag: 'GATHERING' },
  { id: 'family', label: 'Syukuran & Reuni', tag: 'FAMILY MOMENT' },
];

const SIMULATOR_PRESETS = [
  {
    id: 'ginger',
    name: 'KUMA GINGER 400',
    desc: 'Hangat keemasan khas roll film 35mm',
    filterCss: 'sepia(0.18) saturate(1.22) contrast(1.06) brightness(1.02)',
    bgGradient: 'from-[#D96B27]/35 via-[#B83A2D]/20 to-[#1C1B19]/75',
  },
  {
    id: 'salatiga',
    name: 'SALATIGA 200',
    desc: 'Sejuk natural dengan bayangan lembut',
    filterCss: 'saturate(0.95) contrast(1.08) hue-rotate(-6deg) brightness(1.03)',
    bgGradient: 'from-[#6E7A67]/40 via-[#2B2926]/30 to-[#1C1B19]/80',
  },
  {
    id: 'kopeng',
    name: 'KOPENG MONO',
    desc: 'Hitam putih klasik penuh karakter',
    filterCss: 'grayscale(1) contrast(1.24) brightness(0.98)',
    bgGradient: 'from-neutral-600/40 via-neutral-800/40 to-black/85',
  },
  {
    id: 'digicam',
    name: 'DIGICAM 04',
    desc: 'Sentuhan flash nostalgia awal 2000-an',
    filterCss: 'saturate(1.32) contrast(1.12) brightness(1.05)',
    bgGradient: 'from-amber-400/30 via-[#B83A2D]/25 to-[#1C1B19]/80',
  },
];

function toSlugFormat(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

function formatRupiah(amount: number): string {
  if (amount === 0) return 'Gratis';
  return 'Rp ' + amount.toLocaleString('id-ID');
}

export default function KumaLandingPage() {
  const router = useRouter();
  const formRef = useRef<HTMLDivElement | null>(null);

  // Simulator kamera interaktif di Hero
  const [simPresetIdx, setSimPresetIdx] = useState<number>(0);
  const [simShotsLeft, setSimShotsLeft] = useState<number>(24);
  const [simFlash, setSimFlash] = useState<boolean>(false);

  // Slider 8 jenjang kapasitas tamu (default index 3 = 50 Tamu)
  const [tierIndex, setTierIndex] = useState<number>(3);
  const selectedTier = KUMA_PACKAGES[tierIndex] || KUMA_PACKAGES[0];
  const totalPhotosQuota =
    selectedTier.id === 'unlimited'
      ? 'Tanpa Batas'
      : `${(selectedTier.maxGuests * selectedTier.shotsPerGuest).toLocaleString('id-ID')} foto`;

  // Form pembuatan acara baru
  const [title, setTitle] = useState<string>('');
  const [slug, setSlug] = useState<string>('');
  const [slugEditedManually, setSlugEditedManually] = useState<boolean>(false);
  const [eventCategory, setEventCategory] = useState<string>('wedding');
  const [revealMode, setRevealMode] = useState<string>('live');
  const [eventDate, setEventDate] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdEvent, setCreatedEvent] = useState<CreatedEventResult | null>(null);
  const [copiedGuestLink, setCopiedGuestLink] = useState<boolean>(false);

  // Pintasan buka dashboard acara lama
  const [showExistingLookup, setShowExistingLookup] = useState<boolean>(false);
  const [existingSlug, setExistingSlug] = useState<string>('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEventDate(new Date().toISOString().slice(0, 10));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const triggerSimShutter = () => {
    setSimFlash(true);
    setSimShotsLeft((prev) => (prev > 1 ? prev - 1 : 24));
    window.setTimeout(() => setSimFlash(false), 180);
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (!slugEditedManually) {
      setSlug(toSlugFormat(value));
    }
  };

  const handleSlugChange = (value: string) => {
    setSlugEditedManually(true);
    setSlug(toSlugFormat(value));
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      // Jika memilih H+1 otomatis set jadwal buka esok hari pukul 09.00 WIB
      let computedRevealAt: string | null = null;
      if (revealMode === 'scheduled' && eventDate) {
        const nextDay = new Date(`${eventDate}T09:00:00+07:00`);
        nextDay.setDate(nextDay.getDate() + 1);
        if (!Number.isNaN(nextDay.getTime())) {
          computedRevealAt = nextDay.toISOString();
        }
      }

      const res = await fetch('/api/events/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug,
          eventDate,
          eventCategory,
          revealMode,
          revealAt: computedRevealAt,
          email,
          password,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFormError(json.error || 'Gagal membuat Kuma Roll. Periksa kembali data Anda.');
        return;
      }

      await getSupabase().auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      setCreatedEvent({ slug: json.slug, title: json.title });
    } catch {
      setFormError('Terjadi gangguan jaringan. Silakan coba beberapa saat lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyGuestUrl = () => {
    if (!createdEvent) return;
    const fullUrl = `${window.location.origin}/e/${createdEvent.slug}`;
    void navigator.clipboard.writeText(fullUrl);
    setCopiedGuestLink(true);
    window.setTimeout(() => setCopiedGuestLink(false), 2500);
  };

  const scrollToCreateForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleGoExistingDashboard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = toSlugFormat(existingSlug);
    if (!cleaned) return;
    router.push(`/dashboard/${cleaned}`);
  };

  const activeSimPreset = SIMULATOR_PRESETS[simPresetIdx];

  return (
    <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#F7F4EF]/90 backdrop-blur-md border-b border-[#DFD9CE]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="w-7 h-7 rounded-full bg-[#1C1B19] text-[#F7F4EF] flex items-center justify-center font-mono text-xs font-semibold group-hover:bg-[#B83A2D] transition">
              k.
            </span>
            <span className="font-bold tracking-tight text-xl text-[#1C1B19]">
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
          </Link>

          <nav className="flex items-center gap-6 text-xs font-medium text-[#57534E]">
            <a href="#cara-kerja" className="hover:text-[#1C1B19] hidden md:inline transition">
              Cara Kerja
            </a>
            <a href="#paket-harga" className="hover:text-[#1C1B19] hidden md:inline transition">
              Harga & Kapasitas
            </a>
            <button
              type="button"
              onClick={() => setShowExistingLookup((prev) => !prev)}
              className="px-3.5 py-2 rounded-full border border-[#DFD9CE] bg-[#EFECE6] hover:border-[#B83A2D] text-[#1C1B19] font-semibold transition"
            >
              Dashboard Host
            </button>
            <button
              type="button"
              onClick={scrollToCreateForm}
              className="hidden sm:inline-flex px-4 py-2 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold transition shadow-sm"
            >
              Coba Gratis
            </button>
          </nav>
        </div>

        {/* Pintasan Masuk Dashboard Acara Lama */}
        {showExistingLookup && (
          <div className="bg-[#EFECE6] border-t border-[#DFD9CE] px-4 py-3">
            <form
              onSubmit={handleGoExistingDashboard}
              className="max-w-xl mx-auto flex flex-col sm:flex-row items-center gap-2"
            >
              <span className="text-xs text-[#57534E] shrink-0">
                Buka Kuma Vault acaramu:
              </span>
              <div className="flex items-center w-full bg-[#F7F4EF] border border-[#DFD9CE] rounded-full px-3.5 py-1.5 text-xs">
                <span className="text-[#78716C] font-mono select-none">/dashboard/</span>
                <input
                  type="text"
                  required
                  placeholder="raka-nadya"
                  value={existingSlug}
                  onChange={(e) => setExistingSlug(e.target.value)}
                  className="bg-transparent outline-none text-[#1C1B19] w-full ml-1 font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-1.5 bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] font-semibold rounded-full text-xs shrink-0 transition"
              >
                Masuk
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 md:px-8 pt-10 pb-16 md:pt-16 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Kolom Kiri: Editorial Story */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-xs font-mono text-[#57534E]">
              <span className="w-2 h-2 rounded-full bg-[#B83A2D]" />
              <span>24 EXP DIGITAL DISPOSABLE CAMERA</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl leading-[1.08] tracking-tight text-[#1C1B19]">
              Lihat hari bahagiamu dari{' '}
              <span className="italic text-[#B83A2D]">mata semua tamu.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-xl">
              Tanpa unduh aplikasi, tanpa ribet login. Cukup letakkan kartu QR{' '}
              <strong className="text-[#1C1B19]">kuma.</strong> di meja tamu—biarkan
              sahabat dan keluarga menjepret 24 ekspose penuh kehangatan untuk dibuka
              bersama di <strong className="text-[#1C1B19]">Kuma Vault</strong>.
            </p>

            {/* Kategori Acara */}
            <div className="flex flex-wrap gap-2 pt-1">
              {EVENT_CATEGORIES.map((cat) => (
                <span
                  key={cat.id}
                  className="px-3 py-1 rounded-full bg-[#EFECE6] border border-[#DFD9CE] text-[11px] font-medium text-[#57534E]"
                >
                  {cat.label}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={scrollToCreateForm}
                className="px-6 py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-sm transition shadow-md"
              >
                Buat Kuma Roll Gratis (5 Tamu)
              </button>
              <a
                href="#paket-harga"
                className="px-6 py-3.5 rounded-full bg-[#EFECE6] hover:bg-[#E5E0D6] border border-[#DFD9CE] text-[#1C1B19] font-semibold text-sm transition"
              >
                Hitung Kapasitas Tamu
              </a>
            </div>
          </div>

          {/* Kolom Kanan: Simulator Kamera Disposable kuma. */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-[360px] bg-[#1C1B19] text-[#F7F4EF] rounded-[32px] p-5 shadow-2xl border border-[#2B2926] space-y-4">
              {/* Top Camera Body */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base tracking-tight">
                    kuma<span className="text-[#B83A2D]">.</span>
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#2B2926] text-[#A8A29E]">
                    SIMULATOR
                  </span>
                </div>
                <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#2B2926] text-[#F7F4EF] border border-white/10">
                  {String(simShotsLeft).padStart(2, '0')} / 24 EXP
                </span>
              </div>

              {/* Viewfinder 4:5 */}
              <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#2B2926] border border-white/10 flex flex-col justify-between p-4">
                <div
                  style={{ filter: activeSimPreset.filterCss }}
                  className={`absolute inset-0 bg-gradient-to-br ${activeSimPreset.bgGradient} transition-all duration-300`}
                />

                {simFlash && (
                  <div className="absolute inset-0 bg-[#F7F4EF] z-30 transition-opacity" />
                )}

                {/* HUD Atas Viewfinder */}
                <div className="relative z-10 flex items-center justify-between text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-black/50 backdrop-blur-sm text-[#F7F4EF]">
                    {activeSimPreset.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/50 backdrop-blur-sm text-amber-300">
                    ⚡ AUTO FLASH
                  </span>
                </div>

                {/* Reticle Tengah */}
                <div className="relative z-10 my-auto mx-auto text-center space-y-2">
                  <div className="w-16 h-16 rounded-full border border-white/40 flex items-center justify-center mx-auto">
                    <span className="w-2 h-2 rounded-full bg-[#B83A2D]" />
                  </div>
                  <p className="font-serif italic text-xl text-[#F7F4EF] drop-shadow">
                    “Candid tawa di meja sahabat”
                  </p>
                  <p className="text-[11px] text-white/75">{activeSimPreset.desc}</p>
                </div>

                {/* Stempel Tanggal Analog */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[10px] text-white/70">Coba tekan tombol shutter →</span>
                  <span className="font-mono text-[11px] text-amber-300/90 tracking-wider">
                    kuma. • 01.12.26
                  </span>
                </div>
              </div>

              {/* Pilihan 4 Preset Film */}
              <div className="grid grid-cols-2 gap-1.5">
                {SIMULATOR_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSimPresetIdx(idx)}
                    className={`px-2.5 py-1.5 rounded-xl text-left font-mono text-[10px] transition border ${
                      simPresetIdx === idx
                        ? 'bg-[#B83A2D] border-[#B83A2D] text-[#F7F4EF] font-semibold'
                        : 'bg-[#2B2926] border-white/5 text-[#A8A29E] hover:text-white'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {/* Deck Shutter Bawah */}
              <div className="flex items-center justify-between pt-1 px-2">
                <span className="text-[11px] font-mono text-[#A8A29E]">ISO 400</span>
                <button
                  type="button"
                  onClick={triggerSimShutter}
                  aria-label="Jepret Simulasi"
                  className="w-14 h-14 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] active:scale-95 border-4 border-[#F7F4EF] shadow-lg transition flex items-center justify-center"
                >
                  <span className="w-9 h-9 rounded-full border border-white/30" />
                </button>
                <span className="text-[11px] font-mono text-[#6E7A67]">READY</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section Cara Kerja */}
      <section
        id="cara-kerja"
        className="border-y border-[#DFD9CE] bg-[#EFECE6]/70 py-16 px-4 md:px-8"
      >
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#B83A2D] font-semibold">
              Cara Kerja kuma.
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1B19]">
              Pengalaman kamera analog, praktis di browser tamu.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: 'Cetak Kartu Meja QR',
                desc: 'Atur acara dalam 1 menit, pilih jadwal buka album (Live atau H+1), dan unduh template kartu meja A6 siap cetak.',
              },
              {
                num: '02',
                title: 'Tamu Jepret 24 Ekspose',
                desc: 'Tamu cukup scan QR, ketik nama panggilan, lalu memotret dengan 4 preset analog. Tetap aman walau sinyal gedung lemah.',
              },
              {
                num: '03',
                title: 'Buka Bersama di Kuma Vault',
                desc: 'Seluruh foto HD terkumpul rapi di dashboardmu. Moderasi dalam 1 klik, atur tema bingkai, dan unduh semua file dalam .ZIP.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-2xl p-6 space-y-3"
              >
                <span className="inline-block font-mono text-xs font-semibold px-2.5 py-1 rounded-full bg-[#EFECE6] text-[#B83A2D]">
                  ROLL {step.num}
                </span>
                <h3 className="font-serif text-2xl text-[#1C1B19]">{step.title}</h3>
                <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section Slider 8 Jenjang Harga */}
      <section id="paket-harga" className="py-16 md:py-24 px-4 md:px-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#B83A2D] font-semibold">
              8 Pilihan Kapasitas Tamu
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl text-[#1C1B19]">
              Bayar sekali, tambah pax cukup bayar selisih.
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] max-w-xl mx-auto">
              Geser titik kapasitas sesuai jumlah tamu undanganmu. Semua paket sudah
              termasuk 24 ekspose per tamu dan penyimpanan kualitas asli (HD).
            </p>
          </div>

          {/* Kartu Kalkulator Slider */}
          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-10 shadow-sm space-y-8">
            {/* Baris Atas: Kapasitas Terpilih & Harga */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFD9CE] pb-6">
              <div className="space-y-1">
                <span className="text-xs font-mono text-[#57534E] uppercase">
                  Kapasitas Terpilih
                </span>
                <div className="flex items-center gap-3">
                  <p className="font-serif text-4xl sm:text-5xl text-[#1C1B19]">
                    {selectedTier.name}
                  </p>
                  {selectedTier.discountBadge && (
                    <span className="px-3 py-1 rounded-full bg-[#B83A2D] text-[#F7F4EF] font-mono text-xs font-semibold">
                      {selectedTier.discountBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[#6E7A67]">
                  Total Kuota: {totalPhotosQuota} ({selectedTier.shotsPerGuest} EXP / tamu)
                </p>
              </div>

              <div className="sm:text-right">
                {selectedTier.originalPrice && (
                  <p className="font-mono text-sm text-[#78716C] line-through">
                    {formatRupiah(selectedTier.originalPrice)}
                  </p>
                )}
                <p className="font-serif text-4xl sm:text-5xl text-[#1C1B19]">
                  {formatRupiah(selectedTier.price)}
                </p>
                <p className="text-[11px] text-[#57534E] mt-1">
                  Sekali bayar per acara • Tanpa langganan bulanan
                </p>
              </div>
            </div>

            {/* Range Slider 0..7 */}
            <div className="space-y-3">
              <input
                type="range"
                min={0}
                max={KUMA_PACKAGES.length - 1}
                step={1}
                value={tierIndex}
                onChange={(e) => setTierIndex(Number(e.target.value))}
                aria-label="Pilih kapasitas tamu"
                className="w-full kuma-slider"
              />

              <div className="grid grid-cols-8 gap-1 text-center">
                {KUMA_PACKAGES.map((pkg, idx) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setTierIndex(idx)}
                    className={`py-1 rounded-lg font-mono text-[10px] sm:text-xs transition ${
                      tierIndex === idx
                        ? 'bg-[#1C1B19] text-[#F7F4EF] font-semibold'
                        : 'text-[#57534E] hover:text-[#1C1B19]'
                    }`}
                  >
                    {pkg.id === 'unlimited' ? '∞' : pkg.maxGuests}
                  </button>
                ))}
              </div>
            </div>

            {/* Daftar Fasilitas & Tombol Aksi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#1C1B19]">
              {[
                'Tanpa unduh aplikasi (Web & QR Scan)',
                '4 Preset Analog + Kunci 1 Filter Utama',
                'Atur Waktu Reveal Kuma Vault (Live / H+1)',
                'Unduh Massal Kualitas Asli (.ZIP HD)',
                '3 Tema Bingkai (Paper, Terakota, 35mm Strip)',
                'Upgrade Tambah Pax Cukup Bayar Selisih',
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-[#6E7A67]/20 text-[#6E7A67] flex items-center justify-center font-bold text-[10px]">
                    ✓
                  </span>
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-[#57534E]">
                Mulai dengan <strong>Trial Gratis (5 Tamu)</strong> terlebih dahulu, lalu
                upgrade ke <strong>{selectedTier.name}</strong> kapan saja lewat QRIS.
              </p>
              <button
                type="button"
                onClick={scrollToCreateForm}
                className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs sm:text-sm transition shrink-0 shadow"
              >
                Mulai Gratis Sekarang →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section Formulir Buat Acara Baru */}
      <section
        ref={formRef}
        id="buat-acara"
        className="border-t border-[#DFD9CE] bg-[#EFECE6] py-16 md:py-24 px-4 md:px-8"
      >
        <div className="max-w-2xl mx-auto">
          {createdEvent ? (
            <div className="bg-[#F7F4EF] border border-[#6E7A67] rounded-3xl p-6 sm:p-10 space-y-6 shadow-xl">
              <div className="space-y-2">
                <span className="inline-block px-3 py-1 rounded-full bg-[#6E7A67]/15 text-[#6E7A67] font-mono text-xs font-semibold">
                  KUMA ROLL SIAP DIGUNAKAN
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1B19]">
                  {createdEvent.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E]">
                  Paket Trial Gratis aktif: <strong>5 Tamu × 24 Ekspose HD</strong>. Kamu
                  bisa langsung uji jepret atau masuk ke dashboard untuk menambah pax.
                </p>
              </div>

              <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl p-4 space-y-2">
                <p className="text-xs font-medium text-[#57534E]">
                  Tautan Kamera Tamu (Siap dijadikan QR Code):
                </p>
                <div className="flex items-center justify-between gap-2 bg-[#F7F4EF] border border-[#DFD9CE] rounded-xl px-3.5 py-2.5">
                  <code className="text-xs font-mono text-[#B83A2D] truncate">
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}/e/${createdEvent.slug}`
                      : `/e/${createdEvent.slug}`}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyGuestUrl}
                    className="px-3.5 py-1.5 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] font-semibold text-xs shrink-0 transition"
                  >
                    {copiedGuestLink ? 'Tersalin!' : 'Salin Link'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href={`/e/${createdEvent.slug}`}
                  target="_blank"
                  className="py-3.5 px-5 rounded-full bg-[#EFECE6] hover:bg-[#E5E0D6] border border-[#DFD9CE] text-[#1C1B19] font-semibold text-xs text-center transition"
                >
                  Uji Kamera Tamu ↗
                </Link>
                <Link
                  href={`/dashboard/${createdEvent.slug}`}
                  className="py-3.5 px-5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-xs text-center transition shadow"
                >
                  Buka Dashboard Host →
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleCreateEvent}
              className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-3xl p-6 sm:p-10 space-y-5 shadow-xl"
            >
              <div className="space-y-1">
                <span className="font-mono text-xs uppercase tracking-widest text-[#B83A2D] font-semibold">
                  Trial Gratis • 5 Tamu × 24 EXP
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#1C1B19]">
                  Siapkan Kuma Roll acaramu
                </h2>
                <p className="text-xs text-[#57534E]">
                  Tidak perlu kartu kredit. Langsung dapatkan link kamera tamu dan kartu meja QR.
                </p>
              </div>

              {formError && (
                <div className="p-3.5 rounded-2xl bg-[#B83A2D]/10 border border-[#B83A2D]/30 text-xs text-[#B83A2D] font-medium">
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1C1B19]">
                  Judul Acara / Nama Pasangan
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pernikahan Raka & Nadya"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1B19]">
                    Kategori Acara
                  </label>
                  <select
                    value={eventCategory}
                    onChange={(e) => setEventCategory(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1B19]">
                    Waktu Buka Kuma Vault
                  </label>
                  <select
                    value={revealMode}
                    onChange={(e) => setRevealMode(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  >
                    <option value="live">Langsung Tampil (Live)</option>
                    <option value="scheduled">Buka Serentak H+1 (09.00 WIB)</option>
                    <option value="locked">Kunci Manual dari Dashboard</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1B19]">
                    Link Kamera Tamu
                  </label>
                  <div className="flex items-center bg-[#EFECE6] border border-[#DFD9CE] focus-within:border-[#B83A2D] rounded-xl px-3.5 py-3 text-xs">
                    <span className="text-[#78716C] font-mono select-none">/e/</span>
                    <input
                      type="text"
                      required
                      placeholder="raka-nadya"
                      value={slug}
                      onChange={(e) => handleSlugChange(e.target.value)}
                      className="bg-transparent outline-none text-[#1C1B19] w-full ml-1 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1B19]">
                    Tanggal Acara
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1B19]">
                    Email Host (Untuk Dashboard)
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#1C1B19]">
                    Password Dashboard
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimal 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#EFECE6] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-sm transition shadow-md disabled:opacity-50"
              >
                {isSubmitting
                  ? 'Menyiapkan Kuma Roll...'
                  : 'Buat Kuma Roll Gratis Sekarang'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#DFD9CE] bg-[#F7F4EF] py-10 px-4 md:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-base text-[#1C1B19]">
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
            <span>— Setiap orang melihat cerita yang berbeda.</span>
          </div>
          <p className="font-mono text-[11px]">© 2026 kuma. Digital Disposable Camera</p>
        </div>
      </footer>
    </main>
  );
}