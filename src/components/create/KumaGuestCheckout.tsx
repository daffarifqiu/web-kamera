'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KumaLogo } from '@/components/KumaLogo';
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
  if (!iso) return 'Fleksibel';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const PRESET_LABEL_MAP: Record<string, string> = {
  '': 'Multi-Film (Bebas Pilih)',
  classic_chrome: 'Classic Chrome',
  classic_neg: 'Classic Neg',
  provia: 'Provia / Standard',
  velvia: 'Velvia / Vivid',
  nostalgic_neg: 'Nostalgic Neg',
  acros: 'Acros Monochrome',
};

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
  const [showTierDropdown, setShowTierDropdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrisModal, setQrisModal] = useState<{
    orderId: string;
    packageName: string;
    amount: number;
    qrImageUrl: string | null;
    slug: string;
  } | null>(null);

  const standardPrice = activePkg.price;
  const unlimitedPrice = Math.round(activePkg.price * 1.35);

  const finalAmount =
    planChoice === 'trial'
      ? 0
      : planChoice === 'unlimited'
      ? unlimitedPrice
      : standardPrice;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Masukkan alamat email aktif untuk menerima link Dashboard & Galeri Kuma.');
      return;
    }

    onUpdateEmail(cleanEmail);
    setSubmitting(true);

    try {
      const res = await fetch('/api/events/guest-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: planChoice === 'trial' ? 'trial' : 'paid',
          unlimitedShots: planChoice === 'unlimited',
          email: cleanEmail,
          title: draft.title || 'Acara Spesial Kami',
          slug: draft.slug,
          eventCategory: draft.eventCategory,
          eventDate: draft.eventDate,
          revealMode: draft.revealMode,
          revealAt: draft.revealAt,
          lockedPreset: draft.lockedPreset,
          frameTheme: draft.frameTheme,
          guestGalleryMode: draft.guestGalleryMode,
          tableCardLabel: draft.tableCardLabel,
          tableCardMessage: draft.tableCardMessage,
          selectedTier: activePkg.id,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Gagal mengaktifkan ruang acara.');
        setSubmitting(false);
        return;
      }

      if (json.mode === 'trial') {
        if (json.canEnterDashboardDirectly) {
          router.push(`/dashboard/${json.slug}`);
        } else {
          router.push(`/login?next=/dashboard/${json.slug}`);
        }
        return;
      }

      setQrisModal({
        orderId: json.orderId,
        packageName: json.packageName,
        amount: json.amount,
        qrImageUrl: json.qrImageUrl,
        slug: json.slug,
      });
      setSubmitting(false);
    } catch {
      setErrorMsg('Gangguan jaringan. Silakan coba lagi.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F7F4EF] via-[#FAF7F3] to-[#F3ECE3] text-[#1C1B19] flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-xl border-b border-[#E6DDD2]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-semibold text-[#57534E] hover:text-[#1C1B19] flex items-center gap-1.5 cursor-pointer"
          >
            <span>←</span>
            <span>Ubah Pengaturan</span>
          </button>

          <Link href="/" className="inline-flex items-center">
            <KumaLogo className="h-7 w-auto" />
          </Link>

          <span className="font-mono text-[11px] font-bold text-[#AD5D4E]">
            LANGKAH AKHIR
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-7 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* KOLOM 1 (ATAS DI MOBILE): PRATINJAU VISUAL ACARAMU YANG SUDAH SIAP */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-[28px] overflow-hidden bg-white/85 backdrop-blur-xl border border-[#E6DDD2] shadow-[0_20px_50px_-18px_rgba(173,93,78,0.16)]">
              {/* Banner Foto Suasana & Pratinjau Hasil Jepretan */}
              <div className="relative h-48 sm:h-52 w-full overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=85"
                  alt={draft.title || 'Acara Spesial'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#191715] via-[#191715]/45 to-transparent" />

                <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/25 font-mono text-[10px] font-bold text-white">
                    SIAP DIAKTIFKAN
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#AD5D4E] font-mono text-[10px] font-bold text-white">
                    {formatDateID(draft.eventDate)}
                  </span>
                </div>

                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#F5DFD6]">
                    {draft.tableCardLabel || 'GALERI KUMA'}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl leading-tight mt-0.5">
                    {draft.title.trim() || 'Acara Spesial Kami'}
                  </h2>
                </div>
              </div>

              {/* Ringkasan Pengaturan yang Sudah Dipilih */}
              <div className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-[#EDE6DC]">
                  <span className="text-[#78716C]">Tautan Kamera</span>
                  <span className="font-mono font-bold text-[#1C1B19]">
                    kuma.id/e/{draft.slug || 'acara-kamu'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#EDE6DC]">
                  <span className="text-[#78716C]">Simulasi Film</span>
                  <span className="font-semibold text-[#1C1B19]">
                    {PRESET_LABEL_MAP[draft.lockedPreset] || 'Multi-Film'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#EDE6DC]">
                  <span className="text-[#78716C]">Waktu Buka Galeri</span>
                  <span className="font-semibold text-[#1C1B19]">
                    {draft.revealMode === 'live'
                      ? 'Langsung Muncul'
                      : draft.revealMode === 'scheduled'
                      ? 'Terjadwal Otomatis'
                      : 'Dibuka Manual Host'}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#78716C]">Kapasitas Tamu</span>
                  <button
                    type="button"
                    onClick={() => setShowTierDropdown((v) => !v)}
                    className="font-bold text-[#AD5D4E] underline underline-offset-4 cursor-pointer"
                  >
                    {activePkg.maxGuests >= 999999
                      ? 'Unlimited Tamu'
                      : `${activePkg.maxGuests} Tamu`}{' '}
                    (Ubah)
                  </button>
                </div>

                {showTierDropdown && (
                  <div className="pt-2 grid grid-cols-2 gap-2">
                    {paidPackages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          onUpdateTier(pkg.id);
                          setShowTierDropdown(false);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          pkg.id === activePkg.id
                            ? 'bg-[#1C1B19] text-white border-[#AD5D4E]'
                            : 'bg-[#FAF7F2] text-[#1C1B19] border-[#E6DDD2]'
                        }`}
                      >
                        <p className="font-bold text-[11px]">
                          {pkg.maxGuests >= 999999 ? 'Unlimited' : `${pkg.maxGuests} Tamu`}
                        </p>
                        <p className="font-mono text-[10px] opacity-80">
                          {formatRupiah(pkg.price)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* KOLOM 2: PILIHAN PAKET & AKTIVASI CEPAT */}
          <form
            onSubmit={handleConfirm}
            className="lg:col-span-7 rounded-[28px] bg-white/90 backdrop-blur-xl border border-[#E6DDD2] p-5 sm:p-8 space-y-6 shadow-[0_20px_50px_-18px_rgba(173,93,78,0.16)]"
          >
            <div className="space-y-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#AD5D4E] font-bold block">
                AKTIVASI RUANG ACARA
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1B19] leading-tight">
                Pilih cara mulai acaramu
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Semua pengaturan di sebelah sudah tersimpan. Kamu bisa coba gratis dulu atau langsung aktifkan paket penuh.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-[#AD5D4E]/10 border border-[#AD5D4E] text-xs font-semibold text-[#AD5D4E]">
                {errorMsg}
              </div>
            )}

            {/* 3 Kartu Pilihan Paket Ramah Mobile */}
            <div className="space-y-3">
              {/* Opsi 1: Coba Gratis */}
              <button
                type="button"
                onClick={() => setPlanChoice('trial')}
                className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  planChoice === 'trial'
                    ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/35 shadow-md'
                    : 'bg-[#FAF7F2] text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm sm:text-base">Coba Gratis Dulu</p>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono text-[9px] font-bold">
                      TANPA BIAYA
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      planChoice === 'trial' ? 'text-[#D6CFC5]' : 'text-[#57534E]'
                    }`}
                  >
                    Uji coba kamera &amp; Galeri Kuma hingga 5 tamu sebelum hari-H. Bisa upgrade kapan saja.
                  </p>
                </div>
                <p className="font-serif text-xl sm:text-2xl font-bold shrink-0">Rp 0</p>
              </button>

              {/* Opsi 2: Paket Standar (24 EXP / Tamu) */}
              <button
                type="button"
                onClick={() => setPlanChoice('standard')}
                className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  planChoice === 'standard'
                    ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/35 shadow-md'
                    : 'bg-[#FAF7F2] text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm sm:text-base">
                      Paket {activePkg.maxGuests >= 999999 ? 'Unlimited' : `${activePkg.maxGuests} Tamu`}
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-[#AD5D4E] text-white font-mono text-[9px] font-bold">
                      POPULER
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      planChoice === 'standard' ? 'text-[#D6CFC5]' : 'text-[#57534E]'
                    }`}
                  >
                    24 jepretan analog per tamu · Kartu meja QR siap cetak · Unduh semua foto HD.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-serif text-xl sm:text-2xl font-bold">
                    {formatRupiah(standardPrice)}
                  </p>
                  <p className="font-mono text-[9px] opacity-70">SEKALI BAYAR</p>
                </div>
              </button>

              {/* Opsi 3: Paket Unlimited Foto */}
              <button
                type="button"
                onClick={() => setPlanChoice('unlimited')}
                className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  planChoice === 'unlimited'
                    ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#AD5D4E] ring-2 ring-[#AD5D4E]/35 shadow-md'
                    : 'bg-[#FAF7F2] text-[#1C1B19] border-[#E6DDD2] hover:border-[#AD5D4E]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm sm:text-base">
                      {activePkg.maxGuests >= 999999 ? 'Unlimited' : `${activePkg.maxGuests} Tamu`} + Unlimited Foto
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 font-mono text-[9px] font-bold">
                      BEBAS JEPRET
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      planChoice === 'unlimited' ? 'text-[#D6CFC5]' : 'text-[#57534E]'
                    }`}
                  >
                    Tamu tidak dibatasi 24 ekspose—bebas memotret sepanjang acara tanpa habis roll.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-serif text-xl sm:text-2xl font-bold">
                    {formatRupiah(unlimitedPrice)}
                  </p>
                  <p className="font-mono text-[9px] opacity-70">SEKALI BAYAR</p>
                </div>
              </button>
            </div>

            {/* 1 Input Email Penerima Link Dashboard & Galeri Kuma */}
            <div className="pt-2 space-y-2">
              <label className="text-xs font-bold text-[#1C1B19] block">
                Email untuk Link Dashboard &amp; Galeri Kuma
              </label>
              <input
                type="email"
                required
                placeholder="nama@email.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full px-4 py-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD2] focus:border-[#AD5D4E] focus:bg-white text-sm font-medium outline-none transition"
              />
              <p className="text-[11px] text-[#78716C]">
                Kami otomatis menyiapkan akses Dashboard acaramu menggunakan email ini.
              </p>
            </div>

            {/* Tombol Utama */}
            <div className="pt-2 space-y-3">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 px-6 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] disabled:opacity-60 text-white font-bold text-sm sm:text-base transition shadow-[0_14px_30px_-8px_rgba(173,93,78,0.5)] cursor-pointer"
              >
                {submitting
                  ? 'Menyiapkan Ruang Acaramu...'
                  : planChoice === 'trial'
                  ? 'Aktifkan Ruang Gratis (5 Tamu) →'
                  : `Lanjut Bayar ${formatRupiah(finalAmount)} →`}
              </button>

              <p className="text-center text-[11px] text-[#78716C]">
                Pembayaran QRIS otomatis terverifikasi · Mendukung GoPay, OVO, DANA, ShopeePay &amp; Mobile Banking
              </p>
            </div>
          </form>
        </div>
      </main>

      {/* Modal Pembayaran QRIS */}
      {qrisModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F7F4EF] border border-[#E6DDD2] rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#AD5D4E] font-bold">
              PINDAI QRIS UNTUK AKTIVASI
            </span>
            <h2 className="font-serif text-2xl">{qrisModal.packageName}</h2>
            <p className="font-serif text-3xl text-[#1C1B19]">
              {formatRupiah(qrisModal.amount)}
            </p>

            {qrisModal.qrImageUrl ? (
              <div className="bg-white p-3.5 rounded-2xl border border-[#E6DDD2] inline-block shadow-xs">
                <img
                  src={qrisModal.qrImageUrl}
                  alt="QRIS kuma."
                  className="w-52 h-52 object-contain mx-auto"
                />
              </div>
            ) : (
              <p className="text-xs text-[#57534E]">
                Silakan selesaikan pembayaran QRIS melalui halaman Dashboard acaramu.
              </p>
            )}

            <p className="text-[11px] text-[#57534E] leading-relaxed">
              Simpan atau tangkap layar QRIS di atas untuk dibayar lewat aplikasi e-wallet / m-banking. Ruang acaramu otomatis aktif setelah terbayar.
            </p>

            <button
              type="button"
              onClick={() => router.push(`/dashboard/${qrisModal.slug}`)}
              className="w-full py-3.5 rounded-full bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-xs font-bold transition cursor-pointer"
            >
              Masuk ke Dashboard Acara →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}