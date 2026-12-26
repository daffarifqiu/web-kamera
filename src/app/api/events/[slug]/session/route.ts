import { NextRequest, NextResponse } from 'next/server';
import {
  computeEventStatus,
  createSupabaseAdmin,
  normalizeAlbumAccessMode,
} from '@/lib/kuma-events';
import { EVENT_DURATION_CONFIG } from '@/lib/kuma-pricing';

function formatOpeningDateId(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabaseAdmin = createSupabaseAdmin();
    if (!supabaseAdmin) {
      return NextResponse.json(
        { ok: false, error: 'SERVER_ERROR' },
        { status: 500 }
      );
    }

    const { slug } = await params;
    const body = await req.json().catch(() => null);
    const sessionToken = body?.sessionToken;
    const rawGuestName =
      typeof body?.guestName === 'string'
        ? body.guestName.trim().slice(0, 40)
        : '';

    if (!slug || !sessionToken || typeof sessionToken !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'INVALID_REQUEST' },
        { status: 400 }
      );
    }

    // 1. Cek metadata & status akses acara lebih dulu agar kuota tamu tidak terpakai saat tutup
    const { data: eventMeta, error: eventError } = await supabaseAdmin
      .from('events')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (eventError) {
      console.error('Fetch event metadata error:', eventError);
      return NextResponse.json(
        { ok: false, error: 'SERVER_ERROR' },
        { status: 500 }
      );
    }

    if (!eventMeta) {
      return NextResponse.json(
        { ok: false, error: 'EVENT_NOT_FOUND' },
        { status: 404 }
      );
    }

    const albumAccessMode = normalizeAlbumAccessMode(
      typeof eventMeta.album_access_mode === 'string'
        ? eventMeta.album_access_mode
        : null
    );
    const tzOffsetMinutes =
      typeof eventMeta.tz_offset_minutes === 'number'
        ? eventMeta.tz_offset_minutes
        : EVENT_DURATION_CONFIG.defaultTzOffsetMinutes;
    const eventDateYmd =
      typeof eventMeta.event_date === 'string'
        ? eventMeta.event_date.slice(0, 10)
        : null;

    const computedStatus = computeEventStatus({
      accessMode: albumAccessMode,
      eventDateYmd,
      expiresAtIso:
        typeof eventMeta.expires_at === 'string' ? eventMeta.expires_at : null,
      tzOffsetMinutes,
    });

    if (computedStatus.status === 'expired') {
      return NextResponse.json(
        {
          ok: false,
          error: 'EVENT_EXPIRED',
          message: 'Masa simpan galeri acara ini sudah berakhir.',
          albumStatus: computedStatus.status,
          albumStatusLabel: computedStatus.label,
        },
        { status: 410 }
      );
    }

    if (albumAccessMode === 'force_closed') {
      return NextResponse.json(
        {
          ok: false,
          error: 'EVENT_CLOSED',
          message:
            'Akses kamera dan album sedang ditutup sementara oleh penyelenggara acara.',
          albumStatus: computedStatus.status,
          albumStatusLabel: computedStatus.label,
          cameraOpensAt: computedStatus.cameraOpensAt,
          cameraClosesAt: computedStatus.cameraClosesAt,
        },
        { status: 403 }
      );
    }

    if (computedStatus.status === 'scheduled') {
      const openLabel = formatOpeningDateId(computedStatus.cameraOpensAt);
      return NextResponse.json(
        {
          ok: false,
          error: 'EVENT_NOT_OPEN',
          message: openLabel
            ? `Kamera acara ini otomatis aktif mulai ${openLabel} pukul 00:00 WIB.`
            : 'Kamera acara ini belum dibuka oleh penyelenggara.',
          albumStatus: computedStatus.status,
          albumStatusLabel: computedStatus.label,
          cameraOpensAt: computedStatus.cameraOpensAt,
          cameraClosesAt: computedStatus.cameraClosesAt,
        },
        { status: 403 }
      );
    }

    // 2. Daftarkan/lanjutkan sesi tamu (untuk status 'open' maupun 'closed' pasca 2 hari agar galeri tetap terbaca)
    const { data, error } = await supabaseAdmin.rpc('join_event_session', {
      p_slug: slug,
      p_session_token: sessionToken,
    });

    if (error) {
      console.error('RPC join_event_session error:', error);
      return NextResponse.json(
        { ok: false, error: 'SERVER_ERROR' },
        { status: 500 }
      );
    }

    if (!data?.ok) {
      const code = data?.error || 'DEFAULT';
      const statusMap: Record<string, number> = {
        EVENT_NOT_FOUND: 404,
        EVENT_EXPIRED: 410,
        GUEST_QUOTA_FULL: 403,
      };
      return NextResponse.json(
        { ok: false, error: code },
        { status: statusMap[code] || 400 }
      );
    }

    let savedGuestName = rawGuestName;
    let totalMoments = 0;
    let activeGuests = 1;
    let fallbackPhotoId: string | null = null;

    if (eventMeta.id) {
      if (rawGuestName) {
        await supabaseAdmin
          .from('guest_sessions')
          .update({ guest_name: rawGuestName })
          .eq('event_id', eventMeta.id)
          .eq('session_token', sessionToken);
      } else {
        const { data: existingSession } = await supabaseAdmin
          .from('guest_sessions')
          .select('guest_name')
          .eq('event_id', eventMeta.id)
          .eq('session_token', sessionToken)
          .maybeSingle();
        savedGuestName = existingSession?.guest_name || '';
      }

      const [momentsRes, guestsRes, firstPhotoRes] = await Promise.all([
        supabaseAdmin
          .from('photos')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', eventMeta.id)
          .eq('is_hidden', false),
        supabaseAdmin
          .from('guest_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', eventMeta.id),
        supabaseAdmin
          .from('photos')
          .select('id')
          .eq('event_id', eventMeta.id)
          .eq('is_hidden', false)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);

      totalMoments = momentsRes.count || 0;
      activeGuests = Math.max(1, guestsRes.count || 1);
      fallbackPhotoId = firstPhotoRes.data?.id || null;
    }

    const isVaultLocked =
      eventMeta.reveal_mode === 'locked' ||
      (eventMeta.reveal_mode === 'scheduled' &&
        Boolean(eventMeta.reveal_at) &&
        new Date() < new Date(eventMeta.reveal_at));

    const customCover =
      typeof eventMeta.cover_photo_url === 'string' &&
      eventMeta.cover_photo_url.trim()
        ? eventMeta.cover_photo_url.trim()
        : null;

    const coverPhotoUrl =
      customCover ||
      (!isVaultLocked && fallbackPhotoId
        ? `/api/photos/stream?id=${fallbackPhotoId}&variant=preview&st=${encodeURIComponent(sessionToken)}`
        : null);

    return NextResponse.json({
      ...data,
      guestName: savedGuestName,
      eventMeta: {
        title: eventMeta.title,
        eventDate: eventMeta.event_date,
        eventCategory: eventMeta.event_category || 'wedding',
        revealMode: eventMeta.reveal_mode || 'live',
        revealAt: eventMeta.reveal_at || null,
        isVaultLocked,
        lockedPreset: eventMeta.locked_preset || null,
        frameTheme: eventMeta.frame_theme || 'paper',
        guestGalleryMode: eventMeta.guest_gallery_mode || 'own_only',
        shotsPerGuest: eventMeta.shots_per_guest || 24,
        maxGuests: Number(eventMeta.max_guests || 5),
        expiresAt: eventMeta.expires_at || null,
        totalMoments,
        activeGuests,
        coverPhotoUrl,
        albumAccessMode,
        albumStatus: computedStatus.status,
        albumStatusLabel: computedStatus.label,
        isCameraOpen: computedStatus.isOpen,
        cameraOpensAt: computedStatus.cameraOpensAt,
        cameraClosesAt: computedStatus.cameraClosesAt,
        allowLikes:
          typeof eventMeta.allow_likes === 'boolean'
            ? eventMeta.allow_likes
            : EVENT_DURATION_CONFIG.defaultAllowLikes,
      },
    });
  } catch (err) {
    console.error('Session API error:', err);
    return NextResponse.json(
      { ok: false, error: 'SERVER_ERROR' },
      { status: 500 }
    );
  }
}