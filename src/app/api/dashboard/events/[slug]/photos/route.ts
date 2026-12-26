import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { auth } from '@/lib/auth';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

function getSupabaseAdmin(): SupabaseClient {
  return createClient(
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

async function verifyEventOwner(
  _req: NextRequest,
  slug: string,
  supabaseAdmin: SupabaseClient
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return { error: 'UNAUTHORIZED', status: 401 };
  }

  const user = session.user as { id: string; email: string; role?: string };

  const { data: event, error: eventError } = await supabaseAdmin
    .from('events')
    .select('*')
    .eq('slug', slug)
    .single();

  if (eventError || !event) {
    return { error: 'EVENT_NOT_FOUND', status: 404 };
  }

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const isAdmin =
    user.role === 'admin' || adminEmails.includes(user.email.toLowerCase());

  if (event.owner_id !== user.id && !isAdmin) {
    return { error: 'FORBIDDEN_NOT_OWNER', status: 403 };
  }

  return { user, event };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { slug } = await params;

    const ownerCheck = await verifyEventOwner(req, slug, supabaseAdmin);
    if ('error' in ownerCheck) {
      return NextResponse.json(
        { error: ownerCheck.error },
        { status: ownerCheck.status }
      );
    }

    const { event } = ownerCheck;

    const [{ count: activeGuests }, { data: photos, error: photosError }] =
      await Promise.all([
        supabaseAdmin
          .from('guest_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', event.id),
        supabaseAdmin
          .from('photos')
          .select(
            'id, r2_object_key, r2_preview_key, filter_used, preset, guest_name, is_hidden, created_at'
          )
          .eq('event_id', event.id)
          .order('created_at', { ascending: false }),
      ]);

    if (photosError) {
      return NextResponse.json({ error: 'FAILED_FETCH_PHOTOS' }, { status: 500 });
    }

    const items = (photos || []).map((photo) => ({
      id: photo.id,
      r2_object_key: photo.r2_object_key,
      r2_preview_key: photo.r2_preview_key,
      filter_used: photo.filter_used || 'ginger',
      preset: photo.preset || photo.filter_used || 'ginger',
      guest_name: photo.guest_name || 'Tamu',
      is_hidden: Boolean(photo.is_hidden),
      created_at: photo.created_at,
      previewUrl: `/api/photos/stream?id=${photo.id}&variant=preview`,
      originalUrl: `/api/photos/stream?id=${photo.id}&variant=original`,
      downloadUrl: `/api/photos/stream?id=${photo.id}&variant=original&download=1`,
    }));

    return NextResponse.json({
      event: {
        id: event.id,
        slug: event.slug,
        title: event.title,
        event_date: event.event_date,
        event_category: event.event_category || 'wedding',
        reveal_mode: event.reveal_mode || 'live',
        reveal_at: event.reveal_at || null,
        locked_preset: event.locked_preset || null,
        frame_theme: event.frame_theme || 'paper',
        table_card_label: event.table_card_label || 'MEJA TAMU',
        table_card_message:
          event.table_card_message ||
          'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Galeri Kuma.',
        package_tier: event.package_tier || 'trial_5',
        max_guests: event.max_guests || 5,
        shots_per_guest: event.shots_per_guest || 24,
        paid_amount: Number(event.paid_amount) || 0,
        guest_gallery_mode: event.guest_gallery_mode || 'own_only',
        cover_photo_url: event.cover_photo_url || null,
        expires_at: event.expires_at,
      },
      stats: {
        activeGuests: activeGuests || 0,
        totalPhotos: items.length,
        hiddenPhotos: items.filter((p) => p.is_hidden).length,
      },
      photos: items,
    });
  } catch (err) {
    console.error('Dashboard GET error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { slug } = await params;

    const ownerCheck = await verifyEventOwner(req, slug, supabaseAdmin);
    if ('error' in ownerCheck) {
      return NextResponse.json(
        { error: ownerCheck.error },
        { status: ownerCheck.status }
      );
    }

    const { event } = ownerCheck;
    const body = await req.json();

    // Moderasi sembunyikan / tampilkan satu foto
    if (typeof body.photoId === 'string' && typeof body.isHidden === 'boolean') {
      const { error } = await supabaseAdmin
        .from('photos')
        .update({ is_hidden: body.isHidden })
        .eq('id', body.photoId)
        .eq('event_id', event.id);

      if (error) {
        return NextResponse.json({ error: 'FAILED_UPDATE_PHOTO' }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    // Pembaruan pengaturan acara, Galeri Kuma, & kartu meja
    const updates: Record<string, unknown> = {};

    if (body.coverPhotoUrl !== undefined) {
      updates.cover_photo_url = body.coverPhotoUrl || null;
    }
    if (typeof body.coverPhotoId === 'string' && body.coverPhotoId.trim()) {
      updates.cover_photo_url = `/api/photos/stream?id=${encodeURIComponent(body.coverPhotoId.trim())}&variant=preview`;
    }
    if (typeof body.title === 'string' && body.title.trim()) {
      updates.title = body.title.trim();
    }
    if (typeof body.eventDate === 'string' && body.eventDate.trim()) {
      updates.event_date = body.eventDate.trim();
    }
    if (typeof body.eventCategory === 'string') {
      updates.event_category = body.eventCategory;
    }
    if (body.guestGalleryMode === 'own_only' || body.guestGalleryMode === 'all_photos') {
      updates.guest_gallery_mode = body.guestGalleryMode;
    }
    if (
      body.revealMode === 'live' ||
      body.revealMode === 'locked' ||
      body.revealMode === 'scheduled'
    ) {
      updates.reveal_mode = body.revealMode;
    }
    if (body.revealAt !== undefined) {
      updates.reveal_at = body.revealAt;
    }
    if (body.lockedPreset !== undefined) {
      updates.locked_preset = body.lockedPreset || null;
    }
    if (
      body.frameTheme === 'paper' ||
      body.frameTheme === 'terracotta' ||
      body.frameTheme === 'strip35'
    ) {
      updates.frame_theme = body.frameTheme;
    }
    if (typeof body.tableCardLabel === 'string') {
      updates.table_card_label = body.tableCardLabel;
    }
    if (typeof body.tableCardMessage === 'string') {
      updates.table_card_message = body.tableCardMessage;
    }

    if (Object.keys(updates).length > 0) {
      const { error } = await supabaseAdmin
        .from('events')
        .update(updates)
        .eq('id', event.id);

      if (error) {
        return NextResponse.json({ error: 'FAILED_UPDATE_EVENT' }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Dashboard PATCH error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}