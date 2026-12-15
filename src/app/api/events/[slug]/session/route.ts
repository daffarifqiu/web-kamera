import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
  return createClient(url, key);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { slug } = await params;
    const body = await req.json();
    const sessionToken = body?.sessionToken;
    const rawGuestName =
      typeof body?.guestName === 'string' ? body.guestName.trim().slice(0, 40) : '';

    if (!slug || !sessionToken || typeof sessionToken !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'INVALID_REQUEST' },
        { status: 400 }
      );
    }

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

    // Ambil metadata lengkap acara kuma.
    const { data: eventMeta } = await supabaseAdmin
      .from('events')
      .select('*')
      .eq('slug', slug)
      .single();

    let savedGuestName = rawGuestName;
    let totalMoments = 0;
    let activeGuests = 1;
    let fallbackPhotoId: string | null = null;

    if (eventMeta?.id) {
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
      eventMeta?.reveal_mode === 'locked' ||
      (eventMeta?.reveal_mode === 'scheduled' &&
        Boolean(eventMeta?.reveal_at) &&
        new Date() < new Date(eventMeta.reveal_at));

    const customCover =
      typeof eventMeta?.cover_photo_url === 'string' && eventMeta.cover_photo_url.trim()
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
      eventMeta: eventMeta
        ? {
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
          }
        : null,
    });
  } catch (err) {
    console.error('Session API error:', err);
    return NextResponse.json(
      { ok: false, error: 'SERVER_ERROR' },
      { status: 500 }
    );
  }
}