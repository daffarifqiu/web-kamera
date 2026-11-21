// Lokasi: src/app/api/dashboard/events/[slug]/photos/route.ts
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

async function verifyHostOwnership(req: NextRequest, slug: string) {
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return { error: 'UNAUTHORIZED', status: 401 };

  const {
    data: { user },
    error: authError,
  } = await getSupabaseAdmin().auth.getUser(token);

  if (authError || !user) {
    return { error: 'INVALID_TOKEN', status: 401 };
  }

  const { data: event, error: eventError } = await getSupabaseAdmin()
    .from('events')
    .select(
      'id, owner_id, slug, title, event_date, package_tier, max_guests, guest_gallery_mode, expires_at'
    )
    .eq('slug', slug)
    .single();

  if (eventError || !event) {
    return { error: 'EVENT_NOT_FOUND', status: 404 };
  }

  if (event.owner_id !== user.id) {
    return { error: 'FORBIDDEN_NOT_OWNER', status: 403 };
  }

  return { user, event };
}

// GET: Ambil detail acara, statistik tamu, dan daftar foto beserta URL R2
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const authResult = await verifyHostOwnership(req, slug);

    if ('error' in authResult) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { event } = authResult;

    const [{ count: activeGuestsCount }, { data: photos, error: photosError }] =
      await Promise.all([
        getSupabaseAdmin()
          .from('guest_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', event.id),
        getSupabaseAdmin()
          .from('photos')
          .select('id, r2_object_key, r2_preview_key, filter_used, is_hidden, created_at')
          .eq('event_id', event.id)
          .order('created_at', { ascending: false }),
      ]);

    if (photosError) {
      return NextResponse.json({ error: 'FAILED_FETCH_PHOTOS' }, { status: 500 });
    }

    const photoList = photos || [];

    const photosWithUrls = await Promise.all(
      photoList.map(async (photo, index) => {
        const previewKey = photo.r2_preview_key || photo.r2_object_key;
        const fileNumber = String(photoList.length - index).padStart(3, '0');

        const previewCommand = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: previewKey,
        });

        const originalViewCommand = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: photo.r2_object_key,
        });

        const originalDownloadCommand = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: photo.r2_object_key,
          ResponseContentDisposition: `attachment; filename="${slug}-HD-${fileNumber}.jpg"`,
        });

        const [previewUrl, originalUrl, downloadUrl] = await Promise.all([
          getSignedUrl(r2Client, previewCommand, { expiresIn: 3600 }),
          getSignedUrl(r2Client, originalViewCommand, { expiresIn: 3600 }),
          getSignedUrl(r2Client, originalDownloadCommand, { expiresIn: 3600 }),
        ]);

        return {
          ...photo,
          previewUrl,
          originalUrl,
          downloadUrl,
        };
      })
    );

    return NextResponse.json({
      event: {
        id: event.id,
        slug: event.slug,
        title: event.title,
        event_date: event.event_date,
        package_tier: event.package_tier,
        max_guests: event.max_guests,
        guest_gallery_mode: event.guest_gallery_mode || 'own_only',
        expires_at: event.expires_at,
      },
      stats: {
        activeGuests: activeGuestsCount || 0,
        totalPhotos: photoList.length,
        hiddenPhotos: photoList.filter((p) => p.is_hidden).length,
      },
      photos: photosWithUrls,
    });
  } catch (err) {
    console.error('Host dashboard GET error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

// PATCH: Ubah pengaturan privasi galeri tamu atau sembunyikan/tampilkan foto
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const authResult = await verifyHostOwnership(req, slug);

    if ('error' in authResult) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { event } = authResult;
    const body = await req.json();

    // Opsi 1: Ubah mode privasi galeri tamu ('own_only' vs 'all_photos')
    if (body.guestGalleryMode === 'own_only' || body.guestGalleryMode === 'all_photos') {
      const { error } = await getSupabaseAdmin()
        .from('events')
        .update({ guest_gallery_mode: body.guestGalleryMode })
        .eq('id', event.id);

      if (error) {
        return NextResponse.json({ error: 'UPDATE_MODE_FAILED' }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    // Opsi 2: Sembunyikan / tampilkan foto tertentu
    if (typeof body.photoId === 'string' && typeof body.isHidden === 'boolean') {
      const { error } = await getSupabaseAdmin()
        .from('photos')
        .update({ is_hidden: body.isHidden })
        .eq('id', body.photoId)
        .eq('event_id', event.id);

      if (error) {
        return NextResponse.json({ error: 'UPDATE_PHOTO_FAILED' }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  } catch (err) {
    console.error('Host dashboard PATCH error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}