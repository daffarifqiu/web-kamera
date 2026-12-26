import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

function getSupabaseAdmin() {
  return createClient(
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { slug } = await params;
    const { sessionToken } = await req.json();

    if (!slug || !sessionToken) {
      return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 400 });
    }

    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select(
        'id, slug, title, guest_gallery_mode, reveal_mode, reveal_at, frame_theme, expires_at, allow_likes'
      )
      .eq('slug', slug)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    if (new Date() > new Date(event.expires_at)) {
      return NextResponse.json({ error: 'EVENT_EXPIRED' }, { status: 410 });
    }

    const { data: guestSession, error: sessionError } = await supabaseAdmin
      .from('guest_sessions')
      .select('id')
      .eq('event_id', event.id)
      .eq('session_token', sessionToken)
      .single();

    if (sessionError || !guestSession) {
      return NextResponse.json({ error: 'SESSION_NOT_FOUND' }, { status: 403 });
    }

    const isVaultLocked =
      event.reveal_mode === 'locked' ||
      (event.reveal_mode === 'scheduled' &&
        Boolean(event.reveal_at) &&
        new Date() < new Date(event.reveal_at));

    if (isVaultLocked) {
      const { count: myShotCount } = await supabaseAdmin
        .from('photos')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', event.id)
        .eq('guest_session_id', guestSession.id)
        .eq('is_hidden', false);

      return NextResponse.json({
        ok: true,
        isVaultLocked: true,
        revealMode: event.reveal_mode,
        revealAt: event.reveal_at || null,
        frameTheme: event.frame_theme || 'paper',
        mode: event.guest_gallery_mode,
        myPhotoCount: myShotCount || 0,
        photos: [],
      });
    }

    let photoQuery = supabaseAdmin
      .from('photos')
      .select(
        'id, r2_object_key, r2_preview_key, filter_used, preset, guest_name, created_at, guest_session_id'
      )
      .eq('event_id', event.id)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false });

    if (event.guest_gallery_mode !== 'all_photos') {
      photoQuery = photoQuery.eq('guest_session_id', guestSession.id);
    }

    const { data: photos, error: photosError } = await photoQuery;

    if (photosError) {
      return NextResponse.json({ error: 'FAILED_FETCH_PHOTOS' }, { status: 500 });
    }

    const photoIds = (photos || []).map((p) => p.id);
    const likesCountMap = new Map<string, number>();
    const likedByMeSet = new Set<string>();

    if (photoIds.length > 0) {
      const { data: likeRows, error: likeErr } = await supabaseAdmin
        .from('photo_likes')
        .select('photo_id, guest_session_id')
        .in('photo_id', photoIds);

      if (!likeErr && Array.isArray(likeRows)) {
        for (const row of likeRows) {
          const pid = String(row.photo_id);
          likesCountMap.set(pid, (likesCountMap.get(pid) || 0) + 1);
          if (row.guest_session_id === guestSession.id) {
            likedByMeSet.add(pid);
          }
        }
      }
    }

    const items = (photos || []).map((photo) => ({
      id: photo.id,
      isMine: photo.guest_session_id === guestSession.id,
      guestName: photo.guest_name || 'Tamu',
      preset: photo.preset || photo.filter_used || 'ginger',
      createdAt: photo.created_at,
      likesCount: likesCountMap.get(photo.id) || 0,
      likedByMe: likedByMeSet.has(photo.id),
      previewUrl: `/api/photos/stream?id=${photo.id}&variant=preview&st=${encodeURIComponent(sessionToken)}`,
      originalUrl: `/api/photos/stream?id=${photo.id}&variant=original&st=${encodeURIComponent(sessionToken)}`,
      downloadUrl: `/api/photos/stream?id=${photo.id}&variant=original&download=1&st=${encodeURIComponent(sessionToken)}`,
    }));

    return NextResponse.json({
      ok: true,
      isVaultLocked: false,
      allowLikes: event.allow_likes !== false,
      revealMode: event.reveal_mode || 'live',
      revealAt: event.reveal_at || null,
      frameTheme: event.frame_theme || 'paper',
      mode: event.guest_gallery_mode,
      photos: items,
    });
  } catch (err) {
    console.error('Guest gallery API error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}