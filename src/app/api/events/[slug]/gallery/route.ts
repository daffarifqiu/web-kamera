import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getSupabaseAdmin() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    .trim()
    .replace(/^["']+|["']+$/g, '');
  return createClient(url, key);
}

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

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
        'id, slug, title, guest_gallery_mode, reveal_mode, reveal_at, frame_theme, expires_at'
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

    // Jika Kuma Vault masih terkunci, jangan kirim URL foto dulu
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

    const items = await Promise.all(
      (photos || []).map(async (photo, idx) => {
        const previewKey = photo.r2_preview_key || photo.r2_object_key;
        const fileNum = String((photos?.length || 0) - idx).padStart(3, '0');

        const previewCmd = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: previewKey,
        });

        const originalViewCmd = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: photo.r2_object_key,
        });

        const downloadCmd = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: photo.r2_object_key,
          ResponseContentDisposition: `attachment; filename="kuma-${slug}-HD-${fileNum}.jpg"`,
        });

        const [previewUrl, originalUrl, downloadUrl] = await Promise.all([
          getSignedUrl(r2Client, previewCmd, { expiresIn: 3600 }),
          getSignedUrl(r2Client, originalViewCmd, { expiresIn: 3600 }),
          getSignedUrl(r2Client, downloadCmd, { expiresIn: 3600 }),
        ]);

        return {
          id: photo.id,
          isMine: photo.guest_session_id === guestSession.id,
          guestName: photo.guest_name || 'Tamu',
          preset: photo.preset || photo.filter_used || 'ginger',
          createdAt: photo.created_at,
          previewUrl,
          originalUrl,
          downloadUrl,
        };
      })
    );

    return NextResponse.json({
      ok: true,
      isVaultLocked: false,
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