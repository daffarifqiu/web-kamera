'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KUMA_PACKAGES } from '../lib/packages';

const EVENT_CATEGORIES = [
  { id: 'wedding', label: 'Pernikahan & Resepsi' },
  { id: 'engagement', label: 'Lamaran & Sangjit' },
  { id: 'birthday', label: 'Ulang Tahun & Sweet 17' },
  { id: 'corporate', label: 'Gathering & Launching' },
  { id: 'family', label: 'Syukuran & Reuni' },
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

export default function KumaLandingPage() {
  const router = useRouter();
  const [showExistingLookup, setShowExistingLookup] = useState(false);
  const [existingSlug, setExistingSlug] = useState('');

  // Simulator kamera interaktif di Hero
  const [simPresetIdx, setSimPresetIdx] = useState(0);
  const [simShotsLeft, setSimShotsLeft] = useState(24);
  const [simFlash, setSimFlash] = useState(false);

  // Slider 8 jenjang kapasitas tamu & harga
  const [selectedPkgIndex, setSelectedPkgIndex] = useState(2); // Default: 50 Tamu
  const selectedPackage = KUMA_PACKAGES[selectedPkgIndex] || KUMA_PACKAGES[0];

  const handleGoExistingDashboard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = existingSlug
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '')
      .replace(/^dashboard\//, '')
      .replace(/^e\//, '');
    if (!cleaned) return;
    router.push(`/dashboard/${cleaned}`);
  };

  const triggerSimShutter = () => {
    setSimFlash(true);
    setSimShotsLeft((prev) => (prev > 1 ? prev - 1 : 24));
    window.setTimeout(() => setSimFlash(false), 180);
  };

  const activeSimPreset = SIMULATOR_PRESETS[simPresetIdx];
  const isFreeTier = selectedPackage.id === 'trial_5' || selectedPackage.price === 0;

  return (
    <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19]">
      {/* Top Navbar (Mobile-Friendly: Cara Kerja & Harga tetap muncul di HP) */}
      <header className="sticky top-0 z-40 bg-[#F7F4EF]/95 backdrop-blur-md border-b border-[#DFD9CE]">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-8 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <span className="w-7 h-7 rounded-full bg-[#1C1B19] text-[#F7F4EF] flex items-center justify-center font-mono text-xs font-semibold group-hover:bg-[#B83A2D] transition">
              k.
            </span>
            <span className="font-bold tracking-tight text-lg sm:text-xl text-[#1C1B19]">
              kuma<span className="text-[#B83A2D]">.</span>
            </span>
          </Link>

          <nav className="flex items-center gap-2.5 sm:gap-6 text-[11px] sm:text-xs font-medium text-[#57534E]">
            <a href="#cara-kerja" className="hover:text-[#1C1B19] transition whitespace-nowrap">
              Cara Kerja
            </a>
            <a href="#paket-harga" className="hover:text-[#1C1B19] transition whitespace-nowrap">
              Harga
            </a>
            <button
              type="button"
              onClick={() => setShowExistingLookup((prev) => !prev)}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full border border-[#DFD9CE] bg-[#EFECE6] hover:border-[#B83A2D] text-[#1C1B19] font-semibold transition whitespace-nowrap"
            >
              Host
            </button>
            <Link
              href="/create"
              className="hidden sm:inline-flex px-4 py-2 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold transition shadow-sm whitespace-nowrap"
            >
              Coba Gratis
            </Link>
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
              <Link
                href="/create"
                className="px-6 py-3.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] font-semibold text-sm transition shadow-md"
              >
                Buat Kuma Roll Gratis (5 Tamu)
              </Link>
              <a
                href="#paket-harga"
                className="px-6 py-3.5 rounded-full bg-[#EFECE6] hover:bg-[#E5E0D6] border border-[#DFD9CE] text-[#1C1B19] font-semibold text-sm transition"
              >
                Hitung Kapasitas Tamu
              </a>
            </div>
          </div>

          {/* Simulator Kamera Disposable kuma. */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-[360px] bg-[#1C1B19] text-[#F7F4EF] rounded-[32px] p-5 shadow-2xl border border-[#2B2926] space-y-4">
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

              <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#2B2926] border border-white/10 flex flex-col justify-between p-4">
                <div
                  style={{ filter: activeSimPreset.filterCss }}
                  className={`absolute inset-0 bg-gradient-to-br ${activeSimPreset.bgGradient} transition-all duration-300`}
                />

                {simFlash && (
                  <div className="absolute inset-0 bg-[#F7F4EF] z-30 transition-opacity" />
                )}

                <div className="relative z-10 flex items-center justify-between text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-black/50 backdrop-blur-sm text-[#F7F4EF]">
                    {activeSimPreset.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/50 backdrop-blur-sm text-amber-300">
                    ⚡ AUTO FLASH
                  </span>
                </div>

                <div className="relative z-10 my-auto mx-auto text-center space-y-2">
                  <div className="w-16 h-16 rounded-full border border-white/40 flex items-center justify-center mx-auto">
                    <span className="w-2 h-2 rounded-full bg-[#B83A2D]" />
                  </div>
                  <p className="font-serif italic text-xl text-[#F7F4EF] drop-shadow">
                    “Candid tawa di meja sahabat”
                  </p>
                  <p className="text-[11px] text-white/75">{activeSimPreset.desc}</p>
                </div>

                <div className="relative z-10 flex items-center justify-between text-[10px] font-mono text-white/70">
                  <span>35MM LENS</span>
                  <span>01 · 12 · 26</span>
                </div>
              </div>

              {/* Pemilih Preset Simulator */}
              <div className="grid grid-cols-4 gap-1.5">
                {SIMULATOR_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSimPresetIdx(idx)}
                    className={`py-1.5 px-1 rounded-xl font-mono text-[9px] truncate border transition ${
                      simPresetIdx === idx
                        ? 'bg-[#B83A2D] text-white border-[#B83A2D]'
                        : 'bg-[#2B2926] text-[#A8A29E] border-white/5 hover:text-white'
                    }`}
                  >
                    {p.id.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Tombol Shutter Simulator */}
              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  onClick={triggerSimShutter}
                  aria-label="Coba Jepret Simulator"
                  className="w-14 h-14 rounded-full bg-[#F7F4EF] border-4 border-[#B83A2D] active:scale-90 transition flex items-center justify-center shadow-lg"
                >
                  <span className="w-9 h-9 rounded-full bg-[#1C1B19]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cara Kerja 3 Langkah */}
      <section id="cara-kerja" className="py-16 sm:py-24 px-4 md:px-8 border-t border-[#DFD9CE] bg-[#EFECE6]/50">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-widest text-[#B83A2D] font-bold">
              CARA KERJA KUMA.
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl mt-2 leading-tight">
              Semudah meletakkan kamera sekali pakai di setiap meja.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: 'Atur Roll & Cetak Kartu QR',
                desc: 'Pilih nuansa preset film, waktu buka Vault, dan unduh kartu meja A6 siap cetak dalam 10 langkah singkat.',
              },
              {
                num: '02',
                title: 'Tamu Scan & Jepret 24 Ekspose',
                desc: 'Tamu cukup memindai QR dengan kamera ponsel—langsung memotret tanpa mengunduh aplikasi apa pun.',
              },
              {
                num: '03',
                title: 'Buka Bersama di Kuma Vault',
                desc: 'Seluruh foto HD terkumpul rapi dengan bingkai analog dan siap diunduh sekaligus dalam satu arsip ZIP.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-3xl p-7 space-y-3"
              >
                <span className="font-mono text-xs font-bold text-[#B83A2D]">
                  LANGKAH {step.num}
                </span>
                <h3 className="font-serif text-2xl">{step.title}</h3>
                <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Kalkulator Kapasitas & Harga (Slider 8 Jenjang + Tombol Beli Langsung ke /create) */}
      <section id="paket-harga" className="py-16 sm:py-24 px-4 md:px-8 border-t border-[#DFD9CE]">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#B83A2D] font-bold">
              KAPASITAS & HARGA TRANSPARAN
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl">
              Sesuaikan dengan jumlah tamumu
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E]">
              Geser untuk menghitung kapasitas perangkat tamu. Mulai gratis atau langsung pilih paket acaramu.
            </p>
          </div>

          <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-10 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                  {selectedPackage.name}
                </span>
                <p className="font-serif text-3xl sm:text-5xl mt-1">
                  {selectedPackage.maxGuests >= 999999
                    ? 'Unlimited Tamu'
                    : `${selectedPackage.maxGuests} Tamu`}
                </p>
                <p className="text-xs text-[#57534E] mt-1">
                  24 EXP per tamu · Master HD + ZIP · Aktif 30 hari pasca-acara
                </p>
              </div>
              <div className="sm:text-right">
                <p className="font-serif text-3xl sm:text-4xl text-[#1C1B19]">
                  {isFreeTier
                    ? 'Gratis'
                    : `Rp ${selectedPackage.price.toLocaleString('id-ID')}`}
                </p>
                <p className="font-mono text-[10px] text-[#57534E]">
                  {isFreeTier ? 'UJI COBA 5 PERANGKAT' : 'SEKALI BAYAR · TANPA LANGGANAN'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={KUMA_PACKAGES.length - 1}
                step={1}
                value={selectedPkgIndex}
                onChange={(e) => setSelectedPkgIndex(Number(e.target.value))}
                className="w-full accent-[#B83A2D] cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[10px] text-[#57534E]">
                {KUMA_PACKAGES.map((pkg) => (
                  <span key={pkg.id}>
                    {pkg.maxGuests >= 999999 ? '∞' : pkg.maxGuests}
                  </span>
                ))}
              </div>
            </div>

            {/* Tombol Beli Langsung atau Coba Gratis menuju Wizard /create 10 Langkah */}
            <div className="pt-3 border-t border-[#DFD9CE] flex flex-col sm:flex-row gap-3">
              {isFreeTier ? (
                <Link
                  href="/create"
                  className="w-full py-4 px-6 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] font-semibold text-xs sm:text-sm text-center transition shadow-md"
                >
                  Mulai Coba Gratis (5 Tamu) →
                </Link>
              ) : (
                <>
                  <Link
                    href={`/create?tier=${selectedPackage.id}`}
                    className="flex-1 py-4 px-6 rounded-full bg-[#B83A2D] hover:bg-[#9E3024] text-[#F7F4EF] font-semibold text-xs sm:text-sm text-center transition shadow-md"
                  >
                    Beli Paket Ini Sekarang (Rp {selectedPackage.price.toLocaleString('id-ID')}) →
                  </Link>
                  <Link
                    href="/create"
                    className="py-4 px-6 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] hover:border-[#1C1B19] text-[#1C1B19] font-semibold text-xs sm:text-sm text-center transition"
                  >
                    Coba Gratis Dulu
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Banner Ajakan Akhir ke Wizard 10 Langkah */}
      <section className="py-16 sm:py-20 px-4 md:px-8 border-t border-[#DFD9CE]">
        <div className="max-w-4xl mx-auto bg-[#1C1B19] text-[#F7F4EF] rounded-3xl p-8 sm:p-14 text-center space-y-5 shadow-xl">
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
            SIAPKAN ROLL ACARAMU
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl leading-tight">
            Buat roll kamera analog dalam 10 langkah singkat
          </h2>
          <p className="text-xs sm:text-sm text-[#DFD9CE] max-w-xl mx-auto leading-relaxed">
            Kustomisasi kategori acara, preset film, waktu buka Kuma Vault, bingkai foto, hingga desain kartu meja QR.
          </p>
          <div className="pt-2">
            <Link
              href="/create"
              className="inline-flex px-8 py-4 rounded-full bg-[#B83A2D] hover:bg-[#9E3024] text-[#F7F4EF] font-semibold text-xs sm:text-sm transition shadow-lg"
            >
              Mulai Buat Acara Sekarang →
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#DFD9CE] py-10 px-4 md:px-8 text-xs text-[#57534E]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="font-bold text-base text-[#1C1B19]">
            kuma<span className="text-[#B83A2D]">.</span>
          </div>
          <p>Digital Disposable Camera untuk Momen Spesial · Salatiga &amp; Joglosemar</p>
        </div>
      </footer>
    </main>
  );
}