'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { KUMA_PACKAGES, PackageTierId, getPackageById } from '@/lib/packages';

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
] as const;

interface WizardState {
  eventCategory: string;
  title: string;
  slug: string;
  email: string;
  password: string;
  lockedPreset: string; // '' = bebas pilih tamu
  revealMode: 'live' | 'locked' | 'scheduled';
  revealAt: string;
  tableCardLabel: string;
  tableCardMessage: string;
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
  tableCardLabel: 'MEJA TAMU',
  tableCardMessage: 'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Kuma Vault.',
  frameTheme: 'paper',
  guestGalleryMode: 'own_only',
  allowLikes: true,
  eventDate: new Date().toISOString().slice(0, 10),
  selectedTier: 'pax_50',
};

const STORAGE_KEY = 'kuma_create_wizard_v1';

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

  const [form, setForm] = useState<WizardState>(DEFAULT_WIZARD_STATE);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [slugTouched, setSlugTouched] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = useState<'trial' | 'paid' | null>(null);

  // State QRIS bila user memilih opsi "Bayar Paket Pilihan" di langkah ke-10
  const [qrisModal, setQrisModal] = useState<{
    slug: string;
    orderId: string;
    qrImageUrl: string | null;
    amount: number;
    packageName: string;
  } | null>(null);

  // Muat state tersimpan + baca query ?tier=... jika user klik "Beli Paket Ini" dari Landing Page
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
      if (!form.email.includes('@')) {
        setErrorMsg('Masukkan alamat email host yang valid.');
        return;
      }
      if (form.password.length < 6) {
        setErrorMsg('Password akun host minimal 6 karakter.');
        return;
      }
    }
    goToStep(currentStepIndex + 1);
  };

  const handleFinalize = async (mode: 'trial' | 'paid') => {
    setErrorMsg(null);

    if (form.title.trim().length < 3 || !form.email.includes('@') || form.password.length < 6) {
      setErrorMsg('Data nama acara, email, atau password belum lengkap. Kembali ke langkah 2.');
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

      // Opsi 1: Coba Gratis (5 Tamu) -> Langsung masuk Dashboard Host
      if (mode === 'trial') {
        router.push(`/dashboard/${createJson.slug}`);
        return;
      }

      // Opsi 2: Bayar Paket Pilihan -> Langsung terbitkan QRIS Midtrans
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
          targetTier: activePaidPkg.id,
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

  return (
    <main className="min-h-screen bg-[#F7F4EF] text-[#1C1B19] flex flex-col">
      {/* Header Wizard */}
      <header className="sticky top-0 z-30 bg-[#F7F4EF]/95 backdrop-blur border-b border-[#DFD9CE]">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="font-bold text-xl tracking-tight">
            kuma<span className="text-[#B83A2D]">.</span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[#57534E]">
              LANGKAH {currentStepIndex + 1} / {STEP_ORDER.length}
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
            className="h-full bg-[#B83A2D] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Konten Langkah */}
      <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12">
        {errorMsg && (
          <div className="mb-6 bg-[#B83A2D]/10 border border-[#B83A2D] text-[#B83A2D] text-xs font-medium px-4 py-3 rounded-2xl">
            {errorMsg}
          </div>
        )}

        {/* LANGKAH 1: KATEGORI (/create) */}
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
                Pilihan kategori menyesuaikan tata letak kartu meja QR dan label Kuma Vault.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'wedding', title: 'Pernikahan & Resepsi', sub: 'The Wedding Of · Akad & Resepsi', tag: 'THE WEDDING OF' },
                { id: 'engagement', title: 'Lamaran & Sangjit', sub: 'Intimate Engagement Celebration', tag: 'ENGAGEMENT' },
                { id: 'birthday', title: 'Ulang Tahun & Sweet 17', sub: 'Birthday Party & Dinner', tag: 'BIRTHDAY BASH' },
                { id: 'graduation', title: 'Wisuda & Komunitas', sub: 'Graduation & Gathering', tag: 'CELEBRATION' },
                { id: 'corporate', title: 'Acara Perusahaan', sub: 'Brand Launch & Outing', tag: 'OFFICIAL EVENT' },
              ].map((cat) => {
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
                    className={`text-left p-5 rounded-2xl border transition ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19] shadow-lg'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <p className="font-semibold text-sm">{cat.title}</p>
                    <p
                      className={`text-xs mt-1 ${
                        active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                      }`}
                    >
                      {cat.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* LANGKAH 2: NAMA & AKUN HOST (/create/name) */}
        {currentStep.key === 'name' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                02 · IDENTITAS ROLL & HOST
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Beri nama acara & buat akses Host
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Link kamera akan dibagikan ke tamu lewat QR Code, sedangkan email & password digunakan untuk mengelola Kuma Vault.
              </p>
            </div>

            <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-5 sm:p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold block mb-1.5">
                  Nama Acara / Pasangan
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pernikahan Daffa & Intan"
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: slugTouched ? prev.slug : slugify(nextTitle),
                    }));
                  }}
                  className="w-full px-4 py-3 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] focus:border-[#B83A2D] text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1.5">
                  Link Kamera Tamu
                </label>
                <div className="flex items-center bg-[#F7F4EF] border border-[#DFD9CE] rounded-xl px-3.5 py-2.5">
                  <span className="font-mono text-xs text-[#57534E] shrink-0">
                    kuma.id/e/
                  </span>
                  <input
                    type="text"
                    placeholder="daffa-intan"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                    }}
                    className="w-full bg-transparent font-mono text-xs font-semibold text-[#1C1B19] outline-none ml-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#DFD9CE]">
                <div>
                  <label className="text-xs font-semibold block mb-1.5">
                    Email Host
                  </label>
                  <input
                    type="email"
                    placeholder="nama@email.com"
                    value={form.email}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    className="w-full px-4 py-3 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1.5">
                    Password Dashboard (min. 6 karakter)
                  </label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                    className="w-full px-4 py-3 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] focus:border-[#B83A2D] text-xs outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 3: PRESET FILM (/create/preset) */}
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
                Kamu dapat membebaskan tamu mengganti preset atau mengunci satu nuansa film agar seluruh album seragam.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: '', name: 'Bebas Pilih Tamu (4 Preset)', desc: 'Tamu bisa berganti antara Ginger, Salatiga, Mono, & Digicam.' },
                { id: 'ginger', name: 'Kuma Ginger 400', desc: 'Tone hangat keemasan khas roll film 35mm.' },
                { id: 'salatiga', name: 'Salatiga 200', desc: 'Warna natural sejuk dengan kontras lembut.' },
                { id: 'kopeng', name: 'Kopeng Mono', desc: 'Hitam putih klasik penuh emosi dan grain.' },
                { id: 'digicam', name: 'Digicam 04', desc: 'Nostalgia kamera saku awal 2000-an.' },
              ].map((p) => {
                const active = form.lockedPreset === p.id;
                return (
                  <button
                    key={p.id || 'free'}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, lockedPreset: p.id }))}
                    className={`text-left p-5 rounded-2xl border transition ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <p className="font-semibold text-sm">{p.name}</p>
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
                  title: 'Live Reveal (Langsung Muncul)',
                  desc: 'Tamu dapat langsung melihat hasil jepretan di Kuma Vault sesaat setelah memotret.',
                },
                {
                  id: 'locked',
                  title: 'Kunci Hingga Dibuka Manual oleh Host',
                  desc: 'Foto disimpan rahasia di Kuma Vault sampai kamu menekan tombol buka di Dashboard.',
                },
                {
                  id: 'scheduled',
                  title: 'Terjadwal Otomatis (Cuci Cetak)',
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
                    className={`w-full text-left p-5 rounded-2xl border transition ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <p className="font-semibold text-sm">{opt.title}</p>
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

        {/* LANGKAH 5: KARTU MEJA QR (/create/card) */}
        {currentStep.key === 'card' && (
          <div className="space-y-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#B83A2D] font-bold">
                05 · KARTU MEJA A6
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl mt-1">
                Sesuaikan teks pada kartu meja QR
              </h1>
              <p className="text-xs sm:text-sm text-[#57534E] mt-1.5">
                Teks ini otomatis dicetak pada template kartu meja A6 siap unduh di Dashboard Host.
              </p>
            </div>

            <div className="bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-5 sm:p-6 space-y-4">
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

              {/* Pratinjau Mini Kartu Meja */}
              <div className="bg-[#F7F4EF] border border-[#DFD9CE] rounded-2xl p-5 text-center space-y-2 max-w-xs mx-auto shadow-sm">
                <p className="font-mono text-[10px] tracking-widest text-[#B83A2D] font-bold uppercase">
                  {form.tableCardLabel || 'MEJA TAMU'}
                </p>
                <p className="font-serif text-xl">
                  {form.title || 'Nama Acara Kamu'}
                </p>
                <div className="w-20 h-20 mx-auto rounded-xl border-2 border-dashed border-[#1C1B19]/40 flex items-center justify-center font-mono text-[10px] text-[#57534E]">
                  QR CODE
                </div>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  {form.tableCardMessage}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LANGKAH 6: BINGKAI FOTO (/create/frame) */}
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
                Setiap foto tamu akan dibingkai rapi dengan stempel tanggal otomatis.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className={`text-left p-5 rounded-2xl border transition ${
                      active
                        ? 'bg-[#1C1B19] text-[#F7F4EF] border-[#1C1B19]'
                        : 'bg-[#EFECE6] text-[#1C1B19] border-[#DFD9CE] hover:border-[#1C1B19]'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl border mb-3 ${fr.swatch}`} />
                    <p className="font-semibold text-sm">{fr.title}</p>
                    <p
                      className={`text-xs mt-1 ${
                        active ? 'text-[#DFD9CE]' : 'text-[#57534E]'
                      }`}
                    >
                      {fr.desc}
                    </p>
                  </button>
                );
              })}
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

        {/* LANGKAH 8: FITUR LIKES (/create/likes) */}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  val: true,
                  title: 'Aktifkan Tombol Suka (♥)',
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

            {/* Kartu Pemilihan Paket Berbayar */}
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

              {/* 2 OPSI AKHIR: BAYAR PAKET PILIHAN ATAU COBA GRATIS */}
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
              className="px-7 py-3 rounded-full bg-[#1C1B19] hover:bg-[#B83A2D] text-[#F7F4EF] text-xs font-semibold transition"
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