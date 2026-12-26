import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  EVENT_DURATION_CONFIG,
  KUMA_ADDONS,
  type AddonId,
  type AlbumAccessMode,
  type GuestTierId,
  type GuestTierOption,
  computeEventWindow,
  getGuestTierById,
  isAlbumOpenForGuests,
} from '@/lib/kuma-pricing';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

export function createSupabaseAdmin(): SupabaseClient | null {
  const supabaseUrl = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!supabaseUrl || !serviceRoleKey) return null;

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function sanitizeEventSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

const VALID_ADDON_IDS = new Set<string>(KUMA_ADDONS.map((a) => a.id));
const VALID_ACCESS_MODES = new Set<AlbumAccessMode>([
  'scheduled',
  'force_open',
  'force_closed',
]);

const LEGACY_TO_NEW_TIER: Record<string, GuestTierId> = {
  trial_5: 'free-5',
  pax_10: 'kecil-25',
  pax_25: 'kecil-25',
  pax_50: 'kecil-50',
  pax_100: 'acara-100',
  pax_150: 'acara-200',
  pax_200: 'acara-200',
  unlimited: 'acara-500',
};

export function mapLegacyTierToGuestTierId(
  rawTier?: string | null,
  maxGuests?: number | null
): GuestTierId {
  const key = (rawTier || '').trim().toLowerCase();
  if (key in LEGACY_TO_NEW_TIER) {
    return LEGACY_TO_NEW_TIER[key];
  }
  if (
    key === 'free-5' ||
    key === 'kecil-25' ||
    key === 'kecil-50' ||
    key === 'acara-100' ||
    key === 'acara-200' ||
    key === 'acara-300' ||
    key === 'acara-400' ||
    key === 'acara-500'
  ) {
    return key;
  }

  const guests = typeof maxGuests === 'number' ? maxGuests : 5;
  if (guests <= 5) return 'free-5';
  if (guests <= 25) return 'kecil-25';
  if (guests <= 50) return 'kecil-50';
  if (guests <= 100) return 'acara-100';
  if (guests <= 200) return 'acara-200';
  if (guests <= 300) return 'acara-300';
  if (guests <= 400) return 'acara-400';
  return 'acara-500';
}

export function normalizeAlbumAccessMode(raw?: string | null): AlbumAccessMode {
  if (raw && VALID_ACCESS_MODES.has(raw as AlbumAccessMode)) {
    return raw as AlbumAccessMode;
  }
  return 'scheduled';
}

export function normalizeAddonIds(raw: unknown): AddonId[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<AddonId>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_ADDON_IDS.has(item)) {
      unique.add(item as AddonId);
    }
  }
  return Array.from(unique);
}

export type EventStatusKey = 'open' | 'scheduled' | 'closed' | 'expired';

export interface EventComputedStatus {
  status: EventStatusKey;
  label: string;
  isOpen: boolean;
  cameraOpensAt: string | null;
  cameraClosesAt: string | null;
  galleryExpiresAt: string | null;
}

export function computeEventStatus(params: {
  accessMode: AlbumAccessMode;
  eventDateYmd: string | null;
  expiresAtIso: string | null;
  tzOffsetMinutes: number;
  now?: Date;
}): EventComputedStatus {
  const now = params.now ?? new Date();
  const ymd = (params.eventDateYmd || '').slice(0, 10);
  const hasValidDate = /^\d{4}-\d{2}-\d{2}$/.test(ymd);

  const windowDates = hasValidDate
    ? computeEventWindow(ymd, params.tzOffsetMinutes)
    : null;

  const expiresMs = params.expiresAtIso
    ? Date.parse(params.expiresAtIso)
    : windowDates?.galleryExpiresAt.getTime() ?? Number.NaN;

  if (!Number.isNaN(expiresMs) && now.getTime() > expiresMs) {
    return {
      status: 'expired',
      label: 'Berakhir',
      isOpen: false,
      cameraOpensAt: windowDates?.cameraOpensAt.toISOString() ?? null,
      cameraClosesAt: windowDates?.cameraClosesAt.toISOString() ?? null,
      galleryExpiresAt: new Date(expiresMs).toISOString(),
    };
  }

  const isOpen = isAlbumOpenForGuests({
    accessMode: params.accessMode,
    eventDateYmd: hasValidDate ? ymd : null,
    tzOffsetMinutes: params.tzOffsetMinutes,
    now,
  });

  if (params.accessMode === 'force_closed') {
    return {
      status: 'closed',
      label: 'Ditutup',
      isOpen: false,
      cameraOpensAt: windowDates?.cameraOpensAt.toISOString() ?? null,
      cameraClosesAt: windowDates?.cameraClosesAt.toISOString() ?? null,
      galleryExpiresAt: Number.isNaN(expiresMs)
        ? null
        : new Date(expiresMs).toISOString(),
    };
  }

  if (isOpen) {
    return {
      status: 'open',
      label: params.accessMode === 'force_open' ? 'Dibuka manual' : 'Buka sekarang',
      isOpen: true,
      cameraOpensAt: windowDates?.cameraOpensAt.toISOString() ?? null,
      cameraClosesAt: windowDates?.cameraClosesAt.toISOString() ?? null,
      galleryExpiresAt: Number.isNaN(expiresMs)
        ? null
        : new Date(expiresMs).toISOString(),
    };
  }

  if (windowDates && now.getTime() > windowDates.cameraClosesAt.getTime()) {
    return {
      status: 'closed',
      label: 'Selesai memotret',
      isOpen: false,
      cameraOpensAt: windowDates.cameraOpensAt.toISOString(),
      cameraClosesAt: windowDates.cameraClosesAt.toISOString(),
      galleryExpiresAt: Number.isNaN(expiresMs)
        ? null
        : new Date(expiresMs).toISOString(),
    };
  }

  return {
    status: 'scheduled',
    label: 'Terjadwal',
    isOpen: false,
    cameraOpensAt: windowDates?.cameraOpensAt.toISOString() ?? null,
    cameraClosesAt: windowDates?.cameraClosesAt.toISOString() ?? null,
    galleryExpiresAt: Number.isNaN(expiresMs)
      ? null
      : new Date(expiresMs).toISOString(),
  };
}

const EVENT_LEGACY_COLUMNS = [
  'id',
  'owner_id',
  'owner_email',
  'slug',
  'title',
  'event_date',
  'event_category',
  'reveal_mode',
  'reveal_at',
  'locked_preset',
  'frame_theme',
  'table_card_label',
  'table_card_message',
  'package_tier',
  'max_guests',
  'shots_per_guest',
  'paid_amount',
  'guest_gallery_mode',
  'expires_at',
].join(', ');

const EVENT_EXTENDED_COLUMNS = [
  EVENT_LEGACY_COLUMNS,
  'pricing_tier_id',
  'album_access_mode',
  'enabled_addons',
  'allow_likes',
  'custom_logo_url',
  'custom_frame_url',
  'custom_poster_url',
  'tz_offset_minutes',
  'updated_at',
].join(', ');

interface RawEventRow {
  id: string;
  owner_id?: string | null;
  owner_email?: string | null;
  slug: string;
  title: string;
  event_date?: string | null;
  event_category?: string | null;
  reveal_mode?: string | null;
  reveal_at?: string | null;
  locked_preset?: string | null;
  frame_theme?: string | null;
  table_card_label?: string | null;
  table_card_message?: string | null;
  package_tier?: string | null;
  pricing_tier_id?: string | null;
  max_guests?: number | null;
  shots_per_guest?: number | null;
  paid_amount?: number | null;
  guest_gallery_mode?: string | null;
  expires_at?: string | null;
  album_access_mode?: string | null;
  enabled_addons?: unknown;
  allow_likes?: boolean | null;
  custom_logo_url?: string | null;
  custom_frame_url?: string | null;
  custom_poster_url?: string | null;
  tz_offset_minutes?: number | null;
  updated_at?: string | null;
}

export interface HostEventSummary {
  id: string;
  slug: string;
  title: string;
  eventDate: string | null;
  eventCategory: string;
  revealMode: string;
  revealAt: string | null;
  lockedPreset: string | null;
  frameTheme: string;
  tableCardLabel: string;
  tableCardMessage: string;
  packageTierRaw: string;
  tierId: GuestTierId;
  tier: GuestTierOption;
  maxGuests: number;
  shotsPerGuest: number;
  paidAmount: number;
  guestGalleryMode: 'all_photos' | 'own_only';
  albumAccessMode: AlbumAccessMode;
  enabledAddons: AddonId[];
  allowLikes: boolean;
  customLogoUrl: string | null;
  customFrameUrl: string | null;
  customPosterUrl: string | null;
  tzOffsetMinutes: number;
  expiresAt: string | null;
  updatedAt: string | null;
  photoCount: number;
  guestCount: number;
  computedStatus: EventComputedStatus;
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message || '').toLowerCase();
  return msg.includes('does not exist') || msg.includes('schema cache');
}

function isSafeFilterValue(value: string): boolean {
  return value.length > 0 && /^[a-zA-Z0-9._%+\-:@]+$/.test(value);
}

function mapRawEventToSummary(
  row: RawEventRow,
  photoCount: number,
  guestCount: number
): HostEventSummary {
  const tierId = mapLegacyTierToGuestTierId(
    row.pricing_tier_id || row.package_tier,
    row.max_guests
  );
  const tier = getGuestTierById(tierId);
  const albumAccessMode = normalizeAlbumAccessMode(row.album_access_mode);
  const enabledAddons = normalizeAddonIds(row.enabled_addons);
  const tzOffsetMinutes =
    typeof row.tz_offset_minutes === 'number'
      ? row.tz_offset_minutes
      : EVENT_DURATION_CONFIG.defaultTzOffsetMinutes;
  const eventDate = row.event_date ? row.event_date.slice(0, 10) : null;
  const expiresAt = row.expires_at ?? null;

  const computedStatus = computeEventStatus({
    accessMode: albumAccessMode,
    eventDateYmd: eventDate,
    expiresAtIso: expiresAt,
    tzOffsetMinutes,
  });

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    eventDate,
    eventCategory: row.event_category || 'wedding',
    revealMode: row.reveal_mode || 'live',
    revealAt: row.reveal_at ?? null,
    lockedPreset: row.locked_preset ?? null,
    frameTheme: row.frame_theme || 'paper',
    tableCardLabel: row.table_card_label || 'MEJA TAMU',
    tableCardMessage:
      row.table_card_message ||
      'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Galeri Kuma.',
    packageTierRaw: row.package_tier || 'trial_5',
    tierId,
    tier,
    maxGuests: typeof row.max_guests === 'number' ? row.max_guests : tier.maxGuests,
    shotsPerGuest:
      typeof row.shots_per_guest === 'number'
        ? row.shots_per_guest
        : tier.defaultShotsPerGuest,
    paidAmount: typeof row.paid_amount === 'number' ? row.paid_amount : 0,
    guestGalleryMode:
      row.guest_gallery_mode === 'all_photos' ? 'all_photos' : 'own_only',
    albumAccessMode,
    enabledAddons,
    allowLikes:
      typeof row.allow_likes === 'boolean'
        ? row.allow_likes
        : EVENT_DURATION_CONFIG.defaultAllowLikes,
    customLogoUrl: row.custom_logo_url ?? null,
    customFrameUrl: row.custom_frame_url ?? null,
    customPosterUrl: row.custom_poster_url ?? null,
    tzOffsetMinutes,
    expiresAt,
    updatedAt: row.updated_at ?? null,
    photoCount,
    guestCount,
    computedStatus,
  };
}

async function fetchEventCounts(
  supabaseAdmin: SupabaseClient,
  eventIds: string[]
): Promise<{ photos: Map<string, number>; guests: Map<string, number> }> {
  const photos = new Map<string, number>();
  const guests = new Map<string, number>();
  if (eventIds.length === 0) return { photos, guests };

  const [photoRes, guestRes] = await Promise.all([
    supabaseAdmin
      .from('photos')
      .select('event_id')
      .in('event_id', eventIds),
    supabaseAdmin
      .from('guest_sessions')
      .select('event_id')
      .in('event_id', eventIds),
  ]);

  if (!photoRes.error && Array.isArray(photoRes.data)) {
    for (const row of photoRes.data as { event_id?: string | null }[]) {
      if (!row.event_id) continue;
      photos.set(row.event_id, (photos.get(row.event_id) ?? 0) + 1);
    }
  }

  if (!guestRes.error && Array.isArray(guestRes.data)) {
    for (const row of guestRes.data as { event_id?: string | null }[]) {
      if (!row.event_id) continue;
      guests.set(row.event_id, (guests.get(row.event_id) ?? 0) + 1);
    }
  }

  return { photos, guests };
}

export async function getHostEvents(owner: {
  id: string;
  email: string;
}): Promise<{
  events: HostEventSummary[];
  schemaMigrated: boolean;
  error: string | null;
}> {
  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return {
      events: [],
      schemaMigrated: true,
      error: 'Konfigurasi database server belum lengkap.',
    };
  }

  const normalizedEmail = owner.email.trim().toLowerCase();
  const canUseOrFilter =
    isSafeFilterValue(owner.id) && isSafeFilterValue(normalizedEmail);

  const runQuery = async (columns: string) => {
    const base = supabaseAdmin
      .from('events')
      .select(columns)
      .order('event_date', { ascending: false });

    return canUseOrFilter
      ? base.or(`owner_id.eq.${owner.id},owner_email.eq.${normalizedEmail}`)
      : base.eq('owner_id', owner.id);
  };

  let schemaMigrated = true;
  let queryRes = await runQuery(EVENT_EXTENDED_COLUMNS);

  if (queryRes.error && isMissingColumnError(queryRes.error)) {
    schemaMigrated = false;
    queryRes = await runQuery(EVENT_LEGACY_COLUMNS);
  }

  if (queryRes.error) {
    return {
      events: [],
      schemaMigrated,
      error: queryRes.error.message || 'Gagal memuat daftar acara.',
    };
  }

  const rows = (queryRes.data as unknown as RawEventRow[]) || [];
  const counts = await fetchEventCounts(
    supabaseAdmin,
    rows.map((r) => r.id)
  );

  const events = rows.map((row) =>
    mapRawEventToSummary(
      row,
      counts.photos.get(row.id) ?? 0,
      counts.guests.get(row.id) ?? 0
    )
  );

  return { events, schemaMigrated, error: null };
}

export async function getHostEventBySlug(
  owner: { id: string; email: string },
  slug: string
): Promise<{
  event: HostEventSummary | null;
  schemaMigrated: boolean;
  error: string | null;
}> {
  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return {
      event: null,
      schemaMigrated: true,
      error: 'Konfigurasi database server belum lengkap.',
    };
  }

  const cleanSlug = sanitizeEventSlug(slug);
  if (!cleanSlug) {
    return { event: null, schemaMigrated: true, error: null };
  }

  const normalizedEmail = owner.email.trim().toLowerCase();
  const canUseOrFilter =
    isSafeFilterValue(owner.id) && isSafeFilterValue(normalizedEmail);

  const runQuery = async (columns: string) => {
    const base = supabaseAdmin
      .from('events')
      .select(columns)
      .eq('slug', cleanSlug);

    return canUseOrFilter
      ? base
          .or(`owner_id.eq.${owner.id},owner_email.eq.${normalizedEmail}`)
          .maybeSingle()
      : base.eq('owner_id', owner.id).maybeSingle();
  };

  let schemaMigrated = true;
  let queryRes = await runQuery(EVENT_EXTENDED_COLUMNS);

  if (queryRes.error && isMissingColumnError(queryRes.error)) {
    schemaMigrated = false;
    queryRes = await runQuery(EVENT_LEGACY_COLUMNS);
  }

  if (queryRes.error) {
    return {
      event: null,
      schemaMigrated,
      error: queryRes.error.message || 'Gagal memuat detail acara.',
    };
  }

  const row = queryRes.data as unknown as RawEventRow | null;
  if (!row) {
    return { event: null, schemaMigrated, error: null };
  }

  const counts = await fetchEventCounts(supabaseAdmin, [row.id]);
  const event = mapRawEventToSummary(
    row,
    counts.photos.get(row.id) ?? 0,
    counts.guests.get(row.id) ?? 0
  );

  return { event, schemaMigrated, error: null };
}