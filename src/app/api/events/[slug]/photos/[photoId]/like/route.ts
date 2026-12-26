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
  { params }: { params: Promise<{ slug: string; photoId: string }> }
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { slug, photoId } = await params;
    const body = await req.json().catch(() => ({}));
    const sessionToken = String(body?.sessionToken || '').trim();

    if (!slug || !photoId || !sessionToken) {
      return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 400 });
    }

    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select('id, allow_likes, expires_at')
      .eq('slug', slug)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    if (event.allow_likes === false) {
      return NextResponse.json(
        { error: 'LIKES_DISABLED', message: 'Fitur suka foto sedang dinonaktifkan oleh penyelenggara.' },
        { status: 403 }
      );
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

    const { data: photo, error: photoError } = await supabaseAdmin
      .from('photos')
      .select('id')
      .eq('id', photoId)
      .eq('event_id', event.id)
      .eq('is_hidden', false)
      .single();

    if (photoError || !photo) {
      return NextResponse.json({ error: 'PHOTO_NOT_FOUND' }, { status: 404 });
    }

    const { data: existingLike } = await supabaseAdmin
      .from('photo_likes')
      .select('id')
      .eq('photo_id', photo.id)
      .eq('guest_session_id', guestSession.id)
      .maybeSingle();

    let liked = false;
    if (existingLike?.id) {
      await supabaseAdmin.from('photo_likes').delete().eq('id', existingLike.id);
      liked = false;
    } else {
      const { error: insertErr } = await supabaseAdmin.from('photo_likes').insert({
        photo_id: photo.id,
        event_id: event.id,
        guest_session_id: guestSession.id,
      });
      if (insertErr && insertErr.code !== '23505') {
        return NextResponse.json({ error: 'FAILED_TOGGLE_LIKE' }, { status: 500 });
      }
      liked = true;
    }

    const { count } = await supabaseAdmin
      .from('photo_likes')
      .select('id', { count: 'exact', head: true })
      .eq('photo_id', photo.id);

    const likesCount = count ?? 0;

    // Sinkronkan likes_count ke tabel photos (best-effort)
    await supabaseAdmin
      .from('photos')
      .update({ likes_count: likesCount })
      .eq('id', photo.id);

    return NextResponse.json({
      ok: true,
      photoId: photo.id,
      liked,
      likesCount,
    });
  } catch (err) {
    console.error('Toggle like error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}