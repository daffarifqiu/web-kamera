// Lokasi: src/app/api/events/[slug]/gallery/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getSupabaseAdmin() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim().replace(/^["']+|["']+$/g, '');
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
    const { slug } = await params;
    const { sessionToken } = await req.json();

    if (!slug || !sessionToken) {
      return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 400 });
    }

    // 1. Cek data acara & status aktif
    const { data: event, error: eventError } = await getSupabaseAdmin()
      .from('events')
      .select('id, slug, title, guest_gallery_mode, expires_at')
      .eq('slug', slug)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    if (new Date() > new Date(event.expires_at)) {
      return NextResponse.json({ error: 'EVENT_EXPIRED' }, { status: 410 });
    }

    // 2. Validasi sesi perangkat tamu
    const { data: guestSession, error: sessionError } = await getSupabaseAdmin()
      .from('guest_sessions')
      .select('id')
      .eq('event_id', event.id)
      .eq('session_token', sessionToken)
      .single();

    if (sessionError || !guestSession) {
      return NextResponse.json({ error: 'SESSION_NOT_FOUND' }, { status: 403 });
    }

    // 3. Terapkan penyaringan privasi: hanya foto sendiri vs semua foto acara
    let photoQuery = getSupabaseAdmin()
      .from('photos')
      .select('id, r2_object_key, r2_preview_key, filter_used, created_at, guest_session_id')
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

    // 4. Buat Pre-signed URL untuk Preview Grid, Lightbox HD, dan Download HD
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
          ResponseContentDisposition: `attachment; filename="${slug}-HD-${fileNum}.jpg"`,
        });

        const [previewUrl, originalUrl, downloadUrl] = await Promise.all([
          getSignedUrl(r2Client, previewCmd, { expiresIn: 3600 }),
          getSignedUrl(r2Client, originalViewCmd, { expiresIn: 3600 }),
          getSignedUrl(r2Client, downloadCmd, { expiresIn: 3600 }),
        ]);

        return {
          id: photo.id,
          isMine: photo.guest_session_id === guestSession.id,
          createdAt: photo.created_at,
          previewUrl,
          originalUrl,
          downloadUrl,
        };
      })
    );

    return NextResponse.json({
      ok: true,
      mode: event.guest_gallery_mode,
      photos: items,
    });
  } catch (err) {
    console.error('Guest gallery API error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}