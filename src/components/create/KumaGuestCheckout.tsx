'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KumaLogo } from '@/components/KumaLogo';
import { signIn } from '@/lib/auth-client';
import { KUMA_PACKAGES, PackageTierId } from '@/lib/packages';

export interface CheckoutWizardDraft {
  eventCategory: string;
  title: string;
  slug: string;
  email: string;
  lockedPreset: string;
  revealMode: 'live' | 'locked' | 'scheduled';
  revealAt: string;
  tableCardLabel: string;
  tableCardMessage: string;
  tableCardTheme: 'cream' | 'terracotta';
  frameTheme: 'paper' | 'terracotta' | 'strip35';
  guestGalleryMode: 'own_only' | 'all_photos';
  eventDate: string;
  selectedTier: PackageTierId;
}

interface Props {
  draft: CheckoutWizardDraft;
  sessionEmail?: string;
  onUpdateTier: (tier: PackageTierId) => void;
  onUpdateEmail: (email: string) => void;
  onBack: () => void;
}

type PlanChoice = 'trial' | 'standard' | 'unlimited';

function formatRupiah(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function formatDateID(iso?: string): string {
  if (!iso) return 'Tanggal Belum Diatur';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function KumaGuestCheckout({
  draft,
  sessionEmail,
  onUpdateTier,
  onUpdateEmail,
  onBack,
}: Props) {
  const router = useRouter();

  const paidPackages = useMemo(
    () => KUMA_PACKAGES.filter((p) => p.id !== 'trial_5'),
    []
  );

  const activePkg = useMemo(() => {
    return (
      paidPackages.find((p) => p.id === draft.selectedTier) ||
      paidPackages.find((p) => p.id === 'pax_50') ||
      paidPackages[0]
    );
  }, [paidPackages, draft.selectedTier]);

  const [planChoice, setPlanChoice] = useState<PlanChoice>('standard');
  const [emailInput, setEmailInput] = useState(sessionEmail || draft.email || '');
  const [showGuestPicker, setShowGuestPicker] = useState(false);

  // Countdown Early Bird 30 Menit
  const [secondsLeft, setSecondsLeft] = useState(29 * 60 + 45);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const timerLabel = useMemo(() => {
    const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const secs = String(secondsLeft % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }, [secondsLeft]);

  useEffect(() => {
    if (sessionEmail && !emailInput) {
      setEmailInput(sessionEmail);
    }
  }, [sessionEmail, emailInput]);

  const standardPrice = activePkg.price;
  const standardOriginal =
    activePkg.originalPrice || Math.round(standardPrice * 1.25);

  const unlimitedPrice = Math.round(standardPrice * 1.35);
  const unlimitedOriginal = Math.round(unlimitedPrice * 1.25);

  const payableAmount =
    planChoice === 'trial'
      ? 0
      : planChoice === 'unlimited'
      ? unlimitedPrice
      : standardPrice;

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quickLoginModal, setQuickLoginModal] = useState<{ slug: string; email: string } | null>(null);
  const [quickPassword, setQuickPassword] = useState('');
  const [quickLoginErr, setQuickLoginErr] = useState<string | null>(null);
  const [quickLoginLoading, setQuickLoginLoading] = useState(false);
  const [qrisModal, setQrisModal] = useState<{
    slug: string;
    packageName: string;
    amount: number;
    qrImageUrl: string | null;
  } | null>(null);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Email wajib diisi untuk tanda terima & tautan akses Kuma Vault.');
      return;
    }

    onUpdateEmail(cleanEmail);
    setSubmitting(true);

    try {
      const res = await fetch('/api/events/guest-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          email: cleanEmail,
          mode: planChoice === 'trial' ? 'trial' : 'paid',
          unlimitedShots: planChoice === 'unlimited',
          selectedTier: activePkg.id,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Gagal mengaktifkan ruang acara.');
        setSubmitting(false);
        return;
      }

      if (data.mode === 'trial') {
        window.location.assign(`/dashboard/${data.slug}`);
        return;
      }

      setQrisModal({
        slug: data.slug,
        packageName: data.packageName,
        amount: data.amount,
        qrImageUrl: data.qrImageUrl || null,
      });
      setSubmitting(false);
    } catch {
      setErrorMsg('Terjadi gangguan koneksi. Silakan coba beberapa saat lagi.');
      setSubmitting(false);
    }
  };

  const guestDisplay =
    activePkg.maxGuests >= 999999
      ? 'Unlimited tamu'
      : `${activePkg.maxGuests} tamu`;

  const totalShotsDisplay =
    activePkg.maxGuests >= 999999 || planChoice === 'unlimited'
      ? 'Foto tanpa batas'
      : `${(activePkg.maxGuests * 24).toLocaleString('id-ID')} foto`;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EDE7DC] via-[#F7F4EF] to-[#EFECE4] text-[#1C1B19]">
      {/* Top Bar */}
      <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-white/90 border border-[#DCD4C0] flex items-center justify-center text-sm font-bold hover:bg-white transition cursor-pointer shadow-xs"
          aria-label="Kembali ke langkah sebelumnya"
        >
          ←
        </button>

        <Link href="/">
          <KumaLogo className="h-7 w-auto" />
        </Link>

        <div className="px-3.5 py-1.5 rounded-full bg-[#1C1B19] text-[#F7F4EF] font-mono text-xs font-bold flex items-center gap-2 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#B83A2D] animate-pulse" />
          <span>{timerLabel}</span>
        </div>
      </header>

      {/* Main 2-Column Layout */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ================= KOLOM KIRI: VALUE & TRUST STACK ================= */}
        <div className="lg:col-span-7 space-y-8">
          <div className="text-center lg:text-left space-y-2">
            <h1 className="font-serif text-3xl sm:text-4xl italic tracking-tight text-[#1C1B19]">
              Albummu siap!
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Pengaturan ruang kamera acaramu sudah tersimpan. Pilih cara untuk mengaktifkannya—bayar sebelum waktu promo berakhir untuk mengamankan harga hemat paketmu.
            </p>
          </div>

          {/* Kartu Preview Acara */}
          <div className="p-4 sm:p-5 rounded-3xl bg-[#1C1B19] text-[#F7F4EF] flex items-center gap-4 sm:gap-5 shadow-lg">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-[#D98A4E] via-[#B83A2D] to-[#2B221E] shrink-0 flex flex-col items-center justify-center p-2 text-center border border-white/15">
              <span className="font-mono text-[9px] uppercase tracking-widest opacity-80">
                35MM FILM
              </span>
              <span className="font-serif italic text-base mt-0.5">kuma.</span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#D4CCB8]">
                {formatDateID(draft.eventDate)}
              </p>
              <h2 className="font-serif text-xl sm:text-2xl truncate">
                {draft.title || 'Hari Spesial Kita'}
              </h2>
              <p className="text-xs text-[#C7C0B2]">
                {guestDisplay} ·{' '}
                {planChoice === 'unlimited' ? 'Unlimited foto/tamu' : '24 foto per tamu'} ·{' '}
                <strong className="text-white">{totalShotsDisplay}</strong>
              </p>
            </div>
          </div>

          {/* 3 Langkah Cara Kerja */}
          <div className="space-y-4">
            <div className="text-center lg:text-left">
              <h3 className="font-serif italic text-2xl sm:text-3xl">
                Acaramu, dari setiap sudut.
              </h3>
              <p className="text-xs text-[#57534E] mt-1">
                Abadikan momen hangat yang tidak sempat tertangkap fotografer utama.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-white/80 border border-[#DFD9CE] text-center space-y-1.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFECE4] mx-auto flex items-center justify-center font-mono text-xs font-bold">
                  QR
                </div>
                <p className="text-xs font-bold">Pindai QR</p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Tamu bergabung lewat QR tanpa perlu mengunduh aplikasi apa pun.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/80 border border-[#DFD9CE] text-center space-y-1.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFECE4] mx-auto flex items-center justify-center font-mono text-xs font-bold">
                  35mm
                </div>
                <p className="text-xs font-bold">Ambil Foto</p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Setiap tamu memotret dengan roll film analog pribadinya.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/80 border border-[#DFD9CE] text-center space-y-1.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFECE4] mx-auto flex items-center justify-center font-mono text-xs font-bold">
                  VAULT
                </div>
                <p className="text-xs font-bold">Buka Kuma Vault</p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Semua momen terkumpul otomatis & siap diunduh resolusi penuh.
                </p>
              </div>
            </div>
          </div>

          {/* Daftar Fasilitas Termasuk */}
          <div className="space-y-3">
            <h3 className="font-serif italic text-2xl text-center lg:text-left">
              Semua yang kamu butuhkan untuk acaramu.
            </h3>

            <div className="rounded-3xl bg-white/85 border border-[#DFD9CE] divide-y divide-[#EFECE4] text-xs">
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="font-semibold">Kamera Roll Tamu</span>
                <span className="text-[#57534E] font-medium">
                  {guestDisplay} ({totalShotsDisplay})
                </span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="font-semibold">Desain Kartu Meja + Link QR</span>
                <span className="text-[#57534E] font-medium">Siap Cetak & Tanpa Aplikasi</span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="font-semibold">Kontrol Waktu Reveal Vault</span>
                <span className="text-[#57534E] font-medium">Live / Terjadwal / Terkunci</span>
              </div>
              <div className="px-5 py-3.5 flex items-center justify-between">
                <span className="font-semibold">Galeri HD & Unduh Sekaligus (.ZIP)</span>
                <span className="text-[#57534E] font-medium">Masa Aktif 1 Tahun Penuh</span>
              </div>
            </div>
          </div>

          {/* Bonus Gratis */}
          <div className="p-5 rounded-3xl bg-white/85 border border-[#DFD9CE] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#B83A2D]">
                + Bonus Gratis Termasuk
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFECE4]">
                Gratis
              </span>
            </div>
            <h4 className="text-sm font-bold">
              Template Kartu Meja QR Siap Cetak & Bingkai Polaroid Tamu
            </h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Setiap foto tamu otomatis diberi bingkai estetika kuma. lengkap dengan nama pengirimnya untuk kenang-kenangan.
            </p>
          </div>

          {/* Ubah Jumlah Tamu Interaktif */}
          <div className="space-y-3">
            <h3 className="font-serif italic text-2xl text-center lg:text-left">
              Butuh lebih banyak tamu?
            </h3>

            <div className="rounded-3xl bg-white/90 border border-[#DFD9CE] p-5 space-y-4">
              <button
                type="button"
                onClick={() => setShowGuestPicker((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                    UBAH JUMLAH TAMU
                  </span>
                  <span className="text-sm font-bold">
                    Hingga {activePkg.maxGuests >= 999999 ? 'Unlimited' : `${activePkg.maxGuests} tamu`}
                  </span>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#EFECE4]">
                  {showGuestPicker ? 'Tutup ▲' : 'Pilih Kapasitas ▼'}
                </span>
              </button>

              {showGuestPicker && (
                <div className="pt-3 border-t border-[#EFECE4] grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {paidPackages.map((pkg) => {
                    const selected = pkg.id === activePkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          onUpdateTier(pkg.id);
                          if (planChoice === 'trial') {
                            setPlanChoice('standard');
                          }
                        }}
                        className={`py-3 px-2 rounded-2xl border text-center transition cursor-pointer ${
                          selected
                            ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19] font-bold shadow-sm'
                            : 'bg-[#F7F4EF] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                        }`}
                      >
                        <span className="font-serif text-lg block">
                          {pkg.maxGuests >= 999999 ? '∞' : pkg.maxGuests}
                        </span>
                        <span className="text-[10px] opacity-75">pax</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Garansi Uang Kembali 100% */}
          <div className="p-5 rounded-3xl bg-white/85 border border-[#DFD9CE] space-y-1.5">
            <h4 className="font-serif italic text-xl">Garansi uang kembali 100%.</h4>
            <p className="text-xs font-semibold text-[#1C1B19]">
              Pembayaran aman · Sekali bayar, tanpa biaya langganan berulang
            </p>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Acara batal atau diundur? Masa aktif dapat dijadwal ulang kapan saja sebelum hari acara, atau ajukan pengembalian dana penuh bila terjadi kendala teknis dari sistem kami.
            </p>
          </div>
        </div>

        {/* ================= KOLOM KANAN: STICKY CHECKOUT CARD ================= */}
        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <form
            onSubmit={handleActivate}
            className="rounded-3xl bg-[#181715] text-[#F7F4EF] p-5 sm:p-6 space-y-4 shadow-2xl border border-white/10"
          >
            {/* Header Promo Timer */}
            <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-400">
              <span>✦ PROMO EARLY BIRD · Berakhir dalam {timerLabel}</span>
            </div>

            {/* Opsi 1: Coba Gratis */}
            <button
              type="button"
              onClick={() => setPlanChoice('trial')}
              className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                planChoice === 'trial'
                  ? 'bg-white/12 border-white text-white'
                  : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
              }`}
            >
              <div>
                <p className="text-sm font-bold">Coba gratis</p>
                <p className="text-[11px] text-white/65">5 tamu · upgrade kapan saja</p>
              </div>
              <span className="font-serif italic text-lg">Gratis</span>
            </button>

            {/* Opsi 2: Paket Pilihanmu (24 Foto per Tamu) */}
            <button
              type="button"
              onClick={() => setPlanChoice('standard')}
              className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                planChoice === 'standard'
                  ? 'bg-white/14 border-white text-white ring-1 ring-white/40'
                  : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
              }`}
            >
              <div>
                <p className="text-sm font-bold">
                  Paket {activePkg.guestLabel}
                </p>
                <p className="text-[11px] text-white/65">24 foto analog per tamu</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-serif text-xl font-bold">
                  {formatRupiah(standardPrice)}
                </p>
                <div className="flex items-center justify-end gap-1.5 mt-0.5">
                  <span className="text-[11px] line-through text-white/45">
                    {formatRupiah(standardOriginal)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    {activePkg.discountBadge || '-20%'}
                  </span>
                </div>
              </div>
            </button>

            {/* Opsi 3: Paket + Unlimited Foto */}
            <button
              type="button"
              onClick={() => setPlanChoice('unlimited')}
              className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                planChoice === 'unlimited'
                  ? 'bg-white/14 border-white text-white ring-1 ring-white/40'
                  : 'bg-white/5 border-white/10 text-white/80 hover:border-white/30'
              }`}
            >
              <div>
                <p className="text-sm font-bold">Paket + foto unlimited</p>
                <p className="text-[11px] text-white/65">Foto tanpa batas per tamu</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-serif text-xl font-bold">
                  {formatRupiah(unlimitedPrice)}
                </p>
                <div className="flex items-center justify-end gap-1.5 mt-0.5">
                  <span className="text-[11px] line-through text-white/45">
                    {formatRupiah(unlimitedOriginal)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    PRO
                  </span>
                </div>
              </div>
            </button>

            {/* Input Email untuk Tanda Terima & Akses Vault */}
            <div className="pt-1 space-y-1.5">
              <label className="block text-xs font-semibold text-white/90">
                Email untuk tanda terima & akses Vault *
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-4 py-3 rounded-xl bg-[#F7F4EF] text-[#1C1B19] placeholder:text-[#78716C] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#B83A2D]"
              />
              <p className="text-[11px] text-white/55">
                {sessionEmail
                  ? 'Terhubung dengan akun kuma. kamu saat ini.'
                  : 'Tautan dashboard Kuma Vault & tanda terima akan dikirim ke email ini.'}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-2xl bg-[#B83A2D] hover:bg-[#9E3125] disabled:opacity-60 text-[#F7F4EF] text-sm font-bold transition shadow-lg cursor-pointer"
            >
              {submitting
                ? 'Menyiapkan Ruang Acara...'
                : planChoice === 'trial'
                ? 'Aktifkan Ruang Gratis (5 Tamu) →'
                : `Aktifkan Album · ${formatRupiah(payableAmount)}`}
            </button>
          </form>
        </div>
      </div>

      {/* Modal QRIS Instan */}
      {qrisModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl text-[#1C1B19]">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#B83A2D] font-bold">
              PEMBAYARAN QRIS INSTAN
            </span>
            <h2 className="font-serif text-2xl">{qrisModal.packageName}</h2>
            <p className="font-serif text-3xl">{formatRupiah(qrisModal.amount)}</p>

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
                Kode QRIS telah dibuat. Kamu juga bisa menyelesaikan pembayaran melalui Dashboard Host.
              </p>
            )}

            <p className="text-[11px] text-[#57534E] leading-relaxed">
              Pindai QRIS memakai GoPay, OVO, DANA, ShopeePay, atau Mobile Banking. Paket langsung aktif otomatis setelah pembayaran masuk.
            </p>

            <button
              type="button"
              onClick={() => {
                window.location.assign(`/dashboard/${qrisModal.slug}`);
              }}
              className="w-full py-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition cursor-pointer"
            >
              Lanjut ke Dashboard Acara →
            </button>
          </div>
        </div>
      )}
      {/* Modal Verifikasi Cepat Jika Email Sudah Terdaftar di kuma. */}
      {quickLoginModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-[#1C1B19]">
            <div className="text-center space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#B83A2D] font-bold">
                AKUN TERDAFTAR DITEMUKAN
              </span>
              <h3 className="font-serif text-2xl">Ruang acaramu sudah siap!</h3>
              <p className="text-xs text-[#57534E]">
                Email <strong>{quickLoginModal.email}</strong> sudah terdaftar. Verifikasi sekali untuk membuka dashboard acaramu.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void signIn.social({
                  provider: 'google',
                  callbackURL: `/dashboard/${quickLoginModal.slug}`,
                })
              }
              className="w-full py-3 px-4 rounded-full bg-white border border-[#DCD4C0] hover:border-[#1C1B19] text-xs font-semibold transition cursor-pointer"
            >
              Lanjutkan dengan Google →
            </button>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setQuickLoginErr(null);
                setQuickLoginLoading(true);
                const res = await signIn.email({
                  email: quickLoginModal.email,
                  password: quickPassword,
                });
                if (res?.error) {
                  setQuickLoginErr('Kata sandi tidak cocok.');
                  setQuickLoginLoading(false);
                  return;
                }
                window.location.assign(`/dashboard/${quickLoginModal.slug}`);
              }}
              className="space-y-3 pt-2 border-t border-[#DFD9CE]"
            >
              <input
                type="password"
                required
                value={quickPassword}
                onChange={(e) => setQuickPassword(e.target.value)}
                placeholder="Masukkan kata sandi akun kuma."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCD4C0] text-xs"
              />
              {quickLoginErr && (
                <p className="text-xs text-[#B83A2D] font-medium">{quickLoginErr}</p>
              )}
              <button
                type="submit"
                disabled={quickLoginLoading}
                className="w-full py-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition cursor-pointer"
              >
                {quickLoginLoading ? 'Membuka Dashboard...' : 'Masuk & Buka Dashboard →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}