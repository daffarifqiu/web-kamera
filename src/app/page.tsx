// Lokasi: src/app/page.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

let cachedSupabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!cachedSupabase) {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co').trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
    const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key').trim().replace(/^["']+|["']+$/g, '');
    cachedSupabase = createClient(url, key);
  }
  return cachedSupabase;
}

interface CreatedEventResult {
  slug: string;
  title: string;
}

const PRICING_TIERS = [
  {
    name: 'Free Trial',
    price: 'Gratis',
    badge: 'Coba Langsung',
    guests: 'Maksimal 5 Tamu',
    shots: '10 Jepretan / Tamu',
    activeDays: 'Aktif s/d H+3 Acara',
    highlight: false,
    features: [
      '3 Tema Bingkai Film Analog',
      'Mode Offline (Tetap Jalan Tanpa Sinyal)',
      'Unduh Foto Kualitas Asli (HD)',
    ],
  },
  {
    name: 'Intimate',
    price: 'Rp 149.000',
    badge: 'Populer',
    guests: 'Maksimal 50 Tamu',
    shots: '25 Jepretan / Tamu',
    activeDays: 'Aktif 7 Hari',
    highlight: true,
    features: [
      'Semua Fitur Free Trial',
      'Unduh Semua Foto Sekaligus (.ZIP HD)',
      'Saklar Privasi Galeri Bersama (All Photos)',
    ],
  },
  {
    name: 'Grand Wedding',
    price: 'Rp 299.000',
    badge: 'Resepsi Besar',
    guests: 'Maksimal 150 Tamu',
    shots: '30 Jepretan / Tamu',
    activeDays: 'Aktif 14 Hari',
    highlight: false,
    features: [
      'Semua Fitur Intimate',
      'Kapasitas hingga 4.500 Foto HD',
      'Pilih Foto Favorit ke ZIP (Select Photos)',
    ],
  },
  {
    name: 'Unlimited Event',
    price: 'Rp 499.000',
    badge: 'Kapasitas Penuh',
    guests: 'Maksimal 500 Tamu',
    shots: '50 Jepretan / Tamu',
    activeDays: 'Aktif 30 Hari',
    highlight: false,
    features: [
      'Semua Fitur Grand Wedding',
      'Masa Simpan Galeri Lebih Panjang',
      'Dukungan Prioritas Hari-H Acara',
    ],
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

export default function HomeLandingPage() {
  const router = useRouter();
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState<string>('');
  const [slug, setSlug] = useState<string>('');
  const [slugEditedManually, setSlugEditedManually] = useState<boolean>(false);
  const [eventDate, setEventDate] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdEvent, setCreatedEvent] = useState<CreatedEventResult | null>(null);
  const [copiedGuestLink, setCopiedGuestLink] = useState<boolean>(false);

  // Pintasan buka dashboard untuk acara yang sudah ada
  const [showExistingLookup, setShowExistingLookup] = useState<boolean>(false);
  const [existingSlug, setExistingSlug] = useState<string>('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEventDate(new Date().toISOString().slice(0, 10));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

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
      const res = await fetch('/api/events/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug,
          eventDate,
          email,
          password,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFormError(json.error || 'Gagal membuat acara. Silakan periksa data Anda.');
        return;
      }

      // Login otomatis di browser pengantin agar langsung masuk ke dashboard tanpa login ulang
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

  const scrollToForm = () => {
    titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    titleInputRef.current?.focus();
  };

  const handleGoExistingDashboard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = toSlugFormat(existingSlug);
    if (!cleaned) return;
    router.push(`/dashboard/${cleaned}`);
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-white selection:bg-amber-500 selection:text-black">
      {/* Top Navbar */}
      <header className="border-b border-neutral-900 bg-neutral-950/90 backdrop-blur sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            <span className="font-bold tracking-tight text-base">DispoCam</span>
          </div>

          <nav className="flex items-center gap-5 text-xs text-neutral-300">
            <a href="#cara-kerja" className="hover:text-white hidden sm:inline">
              Cara Kerja
            </a>
            <a href="#paket-harga" className="hover:text-white hidden sm:inline">
              Paket Harga
            </a>
            <button
              type="button"
              onClick={() => setShowExistingLookup((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-amber-500/60 text-amber-400 font-semibold transition"
            >
              Buka Dashboard Acara
            </button>
          </nav>
        </div>

        {/* Bar Pintasan Masuk Acara Lama */}
        {showExistingLookup && (
          <div className="bg-neutral-900 border-t border-neutral-800 px-4 py-3">
            <form
              onSubmit={handleGoExistingDashboard}
              className="max-w-xl mx-auto flex flex-col sm:flex-row items-center gap-2"
            >
              <span className="text-xs text-neutral-400 shrink-0">
                Masukkan link acara Anda:
              </span>
              <div className="flex items-center w-full bg-neutral-950 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs">
                <span className="text-neutral-500 select-none">/dashboard/</span>
                <input
                  type="text"
                  required
                  placeholder="contoh: dina-budi-2026"
                  value={existingSlug}
                  onChange={(e) => setExistingSlug(e.target.value)}
                  className="bg-transparent outline-none text-white w-full ml-1"
                />
              </div>
              <button
                type="submit"
                className="w-full sm:w-auto px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-lg text-xs shrink-0"
              >
                Masuk
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Hero Section & Form Pendaftaran Free Trial */}
      <section className="max-w-6xl mx-auto px-4 md:px-8 pt-10 pb-16 md:pt-16 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Kolom Kiri: Value Proposition */}
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold">
              Kamera Film Digital untuk Pernikahan & Acara
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Abadikan Momen Candid Tamu{' '}
              <span className="text-amber-400">Tanpa Instal Aplikasi.</span>
            </h1>

            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
              Letakkan QR Code di meja tamu. Tamu cukup scan, pilih tema bingkai analog
              (Klasik, Terakota, atau Malam), lalu jepret layaknya kamera disposabel. Semua
              foto otomatis terkumpul dalam kualitas asli (HD) di galeri pengantin.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-3">
                <p className="text-lg font-bold text-white">0 App</p>
                <p className="text-[11px] text-neutral-400">Langsung buka di browser HP</p>
              </div>
              <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-3">
                <p className="text-lg font-bold text-amber-400">Offline Ready</p>
                <p className="text-[11px] text-neutral-400">Tersimpan walau sinyal putus</p>
              </div>
              <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-3">
                <p className="text-lg font-bold text-emerald-400">Original HD</p>
                <p className="text-[11px] text-neutral-400">Unduh satuan atau .ZIP</p>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Kartu Form Buat Acara Gratis / Hasil Link Aktif */}
          <div className="lg:col-span-6">
            {createdEvent ? (
              <div className="bg-neutral-900 border border-emerald-500/50 rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl">
                <div className="space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-xs font-bold">
                    Acara Berhasil Dibuat (Paket Free Trial)
                  </span>
                  <h2 className="text-2xl font-bold pt-1">{createdEvent.title}</h2>
                  <p className="text-xs text-neutral-400">
                    Kuota aktif: <strong>5 Tamu</strong> masing-masing{' '}
                    <strong>10 Jepretan HD</strong>.
                  </p>
                </div>

                {/* Kotak Link Kamera Tamu */}
                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-2">
                  <p className="text-xs text-neutral-400 font-medium">
                    Link Kamera untuk Tamu (Siap dijadikan QR Code):
                  </p>
                  <div className="flex items-center justify-between gap-2 bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2">
                    <code className="text-xs text-amber-400 truncate">
                      {typeof window !== 'undefined'
                        ? `${window.location.origin}/e/${createdEvent.slug}`
                        : `/e/${createdEvent.slug}`}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyGuestUrl}
                      className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded text-xs shrink-0"
                    >
                      {copiedGuestLink ? 'Tersalin!' : 'Salin Link'}
                    </button>
                  </div>
                </div>

                {/* Tombol Uji Kamera & Buka Dashboard */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <Link
                    href={`/e/${createdEvent.slug}`}
                    target="_blank"
                    className="py-3 px-4 bg-neutral-800 hover:bg-neutral-700 text-white font-semibold rounded-xl text-xs text-center transition"
                  >
                    Coba Buka Kamera Tamu ↗
                  </Link>
                  <Link
                    href={`/dashboard/${createdEvent.slug}`}
                    className="py-3 px-4 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-xs text-center transition shadow-lg"
                  >
                    Masuk Dashboard Pengantin →
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleCreateEvent}
                className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 sm:p-8 space-y-4 shadow-2xl"
              >
                <div>
                  <span className="text-xs uppercase tracking-wider text-amber-400 font-bold">
                    Coba Gratis Sekarang
                  </span>
                  <h2 className="text-xl font-bold mt-0.5">
                    Buat Kamera Acara (Free Trial)
                  </h2>
                  <p className="text-xs text-neutral-400 mt-1">
                    Gratis untuk 5 perangkat tamu (50 total foto HD). Upgrade kapan saja di
                    dashboard.
                  </p>
                </div>

                {formError && (
                  <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 p-3 rounded-xl">
                    {formError}
                  </p>
                )}

                <div className="space-y-1">
                  <label className="text-xs text-neutral-300 font-medium">
                    Judul Acara / Nama Mempelai
                  </label>
                  <input
                    ref={titleInputRef}
                    type="text"
                    required
                    placeholder="Contoh: The Wedding of Dina & Budi"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 focus:border-amber-500 rounded-xl text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-neutral-300 font-medium">
                      Link Kamera Tamu
                    </label>
                    <div className="flex items-center bg-neutral-950 border border-neutral-700 focus-within:border-amber-500 rounded-xl px-3 py-2.5 text-sm">
                      <span className="text-neutral-500 text-xs select-none">/e/</span>
                      <input
                        type="text"
                        required
                        placeholder="dina-budi"
                        value={slug}
                        onChange={(e) => handleSlugChange(e.target.value)}
                        className="bg-transparent outline-none text-white w-full ml-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-neutral-300 font-medium">
                      Tanggal Acara
                    </label>
                    <input
                      type="date"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full px-3 py-2.5 bg-neutral-950 border border-neutral-700 focus:border-amber-500 rounded-xl text-xs outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-neutral-300 font-medium">
                      Email Pengantin (Untuk Dashboard)
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 focus:border-amber-500 rounded-xl text-xs outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-neutral-300 font-medium">
                      Password Dashboard
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="Minimal 6 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-700 focus:border-amber-500 rounded-xl text-xs outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-sm transition shadow-lg disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Menyiapkan Kamera Acara...'
                    : 'Buat Kamera Acara Gratis Sekarang'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Section Cara Kerja */}
      <section
        id="cara-kerja"
        className="border-t border-neutral-900 bg-neutral-900/30 py-16 px-4 md:px-8"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              Alur Penggunaan
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Semudah Scan QR Code di Meja Tamu
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Buat Link & Cetak QR Code',
                desc: 'Daftarkan judul acara Anda, salin link kamera tamu, dan cetak QR Code pada kartu meja atau welcome board.',
              },
              {
                step: '02',
                title: 'Tamu Jepret dengan 3 Tema Film',
                desc: 'Tamu memindai QR Code dan langsung memotret memakai tema Klasik, Terakota, atau Malam—tetap aman meski sinyal gedung lemah.',
              },
              {
                step: '03',
                title: 'Unduh Semua Foto HD (.ZIP)',
                desc: 'Seluruh foto terkumpul otomatis di Dashboard Pengantin. Pilih foto terbaik dan unduh dalam resolusi penuh tanpa kompresi.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-3"
              >
                <span className="inline-block font-mono text-xs font-bold px-2.5 py-1 rounded bg-amber-500/15 text-amber-400">
                  LANGKAH {item.step}
                </span>
                <h3 className="text-lg font-bold">{item.title}</h3>
                <p className="text-xs text-neutral-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section Paket Harga */}
      <section id="paket-harga" className="py-16 px-4 md:px-8">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              Pilihan Paket
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Mulai Gratis, Upgrade Sesuai Jumlah Tamu
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl p-6 flex flex-col justify-between border ${
                  tier.highlight
                    ? 'bg-neutral-900 border-amber-500 shadow-xl'
                    : 'bg-neutral-900/60 border-neutral-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                      {tier.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        tier.highlight
                          ? 'bg-amber-500 text-black'
                          : 'bg-neutral-800 text-neutral-300'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  </div>

                  <div>
                    <p className="text-2xl font-extrabold text-white">{tier.price}</p>
                    <p className="text-xs text-amber-400 font-medium mt-1">
                      {tier.guests} • {tier.shots}
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">{tier.activeDays}</p>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-neutral-800 text-xs text-neutral-300">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={scrollToForm}
                  className={`mt-6 w-full py-2.5 rounded-xl text-xs font-bold transition ${
                    tier.highlight
                      ? 'bg-amber-500 hover:bg-amber-400 text-black'
                      : 'bg-neutral-800 hover:bg-neutral-700 text-white'
                  }`}
                >
                  Mulai dengan Free Trial
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-900 py-8 px-4 text-center text-xs text-neutral-500">
        <p>© 2026 DispoCam — Kamera Film Digital Acara & Pernikahan.</p>
      </footer>
    </main>
  );
}