export const BRAND_CONFIG = {
  /** Ubah di satu tempat ini jika nanti rebrand (misal ke "Sudut Pandang") */
  name: 'kuma.',
  shortDomain: 'kuma.id',
  copyright: '© 2026 kuma.',
} as const;

export type GuestTierId =
  | 'free-5'
  | 'kecil-25'
  | 'kecil-50'
  | 'acara-100'
  | 'acara-200'
  | 'acara-300'
  | 'acara-400'
  | 'acara-500';

export interface GuestTierOption {
  id: GuestTierId;
  label: string;
  shortLabel: string;
  maxGuests: number;
  price: number;
  defaultShotsPerGuest: number;
  description: string;
  popular?: boolean;
}

export const KUMA_GUEST_TIERS: GuestTierOption[] = [
  {
    id: 'free-5',
    label: 'Coba (maks. 5 tamu)',
    shortLabel: 'Coba 5',
    maxGuests: 5,
    price: 0,
    defaultShotsPerGuest: 24,
    description: 'Buat coba-coba kamera & alur galeri bareng orang terdekat.',
  },
  {
    id: 'kecil-25',
    label: 'Kecil 25 tamu',
    shortLabel: '25 tamu',
    maxGuests: 25,
    price: 99000,
    defaultShotsPerGuest: 24,
    description: 'Pas buat acara intim atau kumpul keluarga kecil.',
  },
  {
    id: 'kecil-50',
    label: 'Kecil 50 tamu',
    shortLabel: '50 tamu',
    maxGuests: 50,
    price: 179000,
    defaultShotsPerGuest: 24,
    description: 'Cocok untuk lamaran, syukuran, atau dinner resepsi.',
  },
  {
    id: 'acara-100',
    label: 'Acara 100 tamu',
    shortLabel: '100 tamu',
    maxGuests: 100,
    price: 329000,
    defaultShotsPerGuest: 24,
    description: 'Pilihan pas buat intimate wedding sampai 100 tamu.',
  },
  {
    id: 'acara-200',
    label: 'Acara 200 tamu',
    shortLabel: '200 tamu',
    maxGuests: 200,
    price: 549000,
    defaultShotsPerGuest: 24,
    description: 'Untuk resepsi sedang dengan banyak momen dari meja tamu.',
    popular: true,
  },
  {
    id: 'acara-300',
    label: 'Acara 300 tamu',
    shortLabel: '300 tamu',
    maxGuests: 300,
    price: 749000,
    defaultShotsPerGuest: 24,
    description: 'Kapasitas lega buat resepsi gedung skala menengah.',
  },
  {
    id: 'acara-400',
    label: 'Acara 400 tamu',
    shortLabel: '400 tamu',
    maxGuests: 400,
    price: 899000,
    defaultShotsPerGuest: 24,
    description: 'Untuk resepsi besar agar lebih banyak tamu ikut memotret.',
  },
  {
    id: 'acara-500',
    label: 'Acara 500 tamu',
    shortLabel: '500 tamu',
    maxGuests: 500,
    price: 999000,
    defaultShotsPerGuest: 24,
    description: 'Paket paling besar hingga 500 tamu dalam satu album acara.',
  },
];

export type AddonId =
  | 'extra-shots-50'
  | 'live-show'
  | 'custom-poster'
  | 'photo-logo'
  | 'custom-frame'
  | 'remove-watermark';

export interface AddonOption {
  id: AddonId;
  label: string;
  description: string;
  price: number;
  extraShots?: number;
}

export const KUMA_ADDONS: AddonOption[] = [
  {
    id: 'extra-shots-50',
    label: 'Tambah +50 jepretan/tamu',
    description: 'Jatah foto tiap tamu bertambah 50 jepretan.',
    price: 149000,
    extraShots: 50,
  },
  {
    id: 'live-show',
    label: 'Live Show',
    description: 'Tampilkan foto tamu langsung di layar acara secara real-time.',
    price: 99000,
  },
  {
    id: 'custom-poster',
    label: 'Poster sendiri',
    description: 'Unggah desain kartu meja QR versimu sendiri.',
    price: 99000,
  },
  {
    id: 'photo-logo',
    label: 'Logo di foto',
    description: 'Pasang monogram atau logo acara di bawah bingkai foto.',
    price: 99000,
  },
  {
    id: 'custom-frame',
    label: 'Bingkai Custom',
    description: 'Gunakan desain bingkai foto buatanmu sendiri.',
    price: 99000,
  },
  {
    id: 'remove-watermark',
    label: `Hapus watermark ${BRAND_CONFIG.name}`,
    description: `Hilangkan tanda kecil ${BRAND_CONFIG.name} di hasil foto tamu.`,
    price: 499000,
  },
];

/**
 * Pengaturan durasi & fitur bawaan acara.
 * Kamera otomatis aktif 2 hari penuh mulai pukul 00:00 di hari acara,
 * tetapi pemilik acara tetap bisa membuka/menutup album kapan saja.
 */
export const EVENT_DURATION_CONFIG = {
  activeDays: 2,
  defaultTzOffsetMinutes: 420, // WIB (UTC+7)
  retentionDays: 30,
  defaultSharedGallery: true, // Galeri Bersama tetap dipertahankan
  defaultAllowLikes: true, // Tombol Like tetap dipertahankan
  hiddenFeatures: ['undangan', 'photobooth'] as const,
} as const;

export type AlbumAccessMode = 'scheduled' | 'force_open' | 'force_closed';

export const ALBUM_ACCESS_OPTIONS: {
  id: AlbumAccessMode;
  label: string;
  description: string;
}[] = [
  {
    id: 'scheduled',
    label: 'Sesuai jadwal',
    description: 'Otomatis aktif 2 hari penuh mulai 00:00 di hari acara.',
  },
  {
    id: 'force_open',
    label: 'Dibuka manual',
    description: 'Album & kamera langsung bisa diakses kapan saja sekarang.',
  },
  {
    id: 'force_closed',
    label: 'Ditutup',
    description: 'Tutup sementara akses kamera & album untuk tamu.',
  },
];

export function getGuestTierById(id: string): GuestTierOption {
  return KUMA_GUEST_TIERS.find((t) => t.id === id) ?? KUMA_GUEST_TIERS[0];
}

export function getAddonById(id: string): AddonOption | undefined {
  return KUMA_ADDONS.find((a) => a.id === id);
}

export function formatRupiah(amount: number): string {
  if (amount <= 0) return 'Gratis';
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function calculateOrderTotal(tierId: GuestTierId, addonIds: AddonId[]) {
  const tier = getGuestTierById(tierId);
  const uniqueIds = Array.from(new Set(addonIds));
  const addons = uniqueIds
    .map((id) => getAddonById(id))
    .filter((item): item is AddonOption => Boolean(item));

  const addonsTotal = addons.reduce((sum, item) => sum + item.price, 0);
  const extraShots = addons.reduce((sum, item) => sum + (item.extraShots ?? 0), 0);

  return {
    tier,
    addons,
    addonsTotal,
    totalPrice: tier.price + addonsTotal,
    totalShotsPerGuest: tier.defaultShotsPerGuest + extraShots,
  };
}

export function computeEventWindow(
  eventDateYmd: string,
  tzOffsetMinutes: number = EVENT_DURATION_CONFIG.defaultTzOffsetMinutes
) {
  const [y, m, d] = eventDateYmd.slice(0, 10).split('-').map(Number);
  const startUtcMs =
    Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0) - tzOffsetMinutes * 60 * 1000;
  const endUtcMs =
    startUtcMs + EVENT_DURATION_CONFIG.activeDays * 24 * 60 * 60 * 1000 - 1;
  const expiresUtcMs =
    startUtcMs + EVENT_DURATION_CONFIG.retentionDays * 24 * 60 * 60 * 1000;

  return {
    cameraOpensAt: new Date(startUtcMs),
    cameraClosesAt: new Date(endUtcMs),
    galleryExpiresAt: new Date(expiresUtcMs),
  };
}

export function isAlbumOpenForGuests(params: {
  accessMode: AlbumAccessMode;
  eventDateYmd?: string | null;
  tzOffsetMinutes?: number;
  now?: Date;
}): boolean {
  if (params.accessMode === 'force_open') return true;
  if (params.accessMode === 'force_closed') return false;
  if (!params.eventDateYmd || !/^\d{4}-\d{2}-\d{2}/.test(params.eventDateYmd)) {
    return false;
  }

  const nowMs = (params.now ?? new Date()).getTime();
  const { cameraOpensAt, cameraClosesAt } = computeEventWindow(
    params.eventDateYmd,
    params.tzOffsetMinutes ?? EVENT_DURATION_CONFIG.defaultTzOffsetMinutes
  );

  return nowMs >= cameraOpensAt.getTime() && nowMs <= cameraClosesAt.getTime();
}