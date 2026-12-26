import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { auth } from '@/lib/auth';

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

function getR2Client() {
  const cleanAccountId = cleanEnvValue(process.env.R2_ACCOUNT_ID)
    .replace(/^https?:\/\//i, '')
    .replace(/\.r2\.cloudflarestorage\.com.*$/i, '');

  return new S3Client({
    region: 'auto',
    endpoint: `https://${cleanAccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cleanEnvValue(process.env.R2_ACCESS_KEY_ID),
      secretAccessKey: cleanEnvValue(process.env.R2_SECRET_ACCESS_KEY),
    },
  });
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const photoId = searchParams.get('id') || '';
  const variant = searchParams.get('variant') || 'preview';
  const isDownload = searchParams.get('download') === '1';
  const guestSessionToken =
    searchParams.get('st') || req.headers.get('x-session-token') || '';

  if (!photoId) {
    return NextResponse.json({ error: 'MISSING_PHOTO_ID' }, { status: 400 });
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: photo, error } = await supabaseAdmin
      .from('photos')
      .select(
        'id, r2_object_key, r2_preview_key, is_hidden, guest_session_id, event_id, events(slug, owner_id, reveal_mode, reveal_at, guest_gallery_mode)'
      )
      .eq('id', photoId)
      .single();

    if (error || !photo) {
      return NextResponse.json({ error: 'PHOTO_NOT_FOUND' }, { status: 404 });
    }

    const eventRel = photo.events as unknown as {
      slug?: string;
      owner_id?: string;
      reveal_mode?: string;
      reveal_at?: string | null;
      guest_gallery_mode?: string;
    } | null;

    // Cek apakah peminta adalah pemilik acara atau Admin/Founder via Better Auth
    let isAuthorizedHost = false;
    try {
      const session = await auth.api.getSession({ headers: await headers() });
      if (session?.user) {
        const u = session.user as { id: string; email: string; role?: string };
        const adminEmails = (process.env.ADMIN_EMAILS || '')
          .split(',')
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
        const isAdmin =
          u.role === 'admin' || adminEmails.includes(u.email.toLowerCase());
        if (isAdmin || (eventRel?.owner_id && eventRel.owner_id === u.id)) {
          isAuthorizedHost = true;
        }
      }
    } catch {
      // Abaikan jika tidak ada sesi login (berarti akses dari tamu)
    }

    if (!isAuthorizedHost) {
      // 1. Foto yang disembunyikan host tidak boleh diakses tamu
      if (photo.is_hidden) {
        return NextResponse.json({ error: 'PHOTO_HIDDEN' }, { status: 403 });
      }

      // 2. Cek apakah Galeri Kuma masih dikunci atau belum masuk jadwal reveal
      const revealMode = eventRel?.reveal_mode || 'live';
      if (revealMode === 'locked') {
        return NextResponse.json({ error: 'VAULT_LOCKED' }, { status: 403 });
      }
      if (revealMode === 'scheduled' && eventRel?.reveal_at) {
        const revealTime = Date.parse(eventRel.reveal_at);
        if (!Number.isNaN(revealTime) && Date.now() < revealTime) {
          return NextResponse.json({ error: 'VAULT_SCHEDULED_LOCKED' }, { status: 403 });
        }
      }

      // 3. Jika mode galeri tamu hanya foto milik sendiri ('own_only'), validasi token sesi tamu
      const galleryMode = eventRel?.guest_gallery_mode || 'own_only';
      if (galleryMode === 'own_only') {
        if (!guestSessionToken || !photo.guest_session_id) {
          return NextResponse.json({ error: 'GUEST_TOKEN_REQUIRED' }, { status: 403 });
        }
        const { data: guestRow } = await supabaseAdmin
          .from('guest_sessions')
          .select('id')
          .eq('id', photo.guest_session_id)
          .eq('session_token', guestSessionToken)
          .maybeSingle();

        if (!guestRow) {
          return NextResponse.json({ error: 'FORBIDDEN_GUEST_PHOTO' }, { status: 403 });
        }
      }
    }

    const objectKey =
      variant === 'original'
        ? photo.r2_object_key
        : photo.r2_preview_key || photo.r2_object_key;

    const bucketName = cleanEnvValue(process.env.R2_BUCKET_NAME);
    const r2 = getR2Client();

    const r2Resp = await r2.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: objectKey,
      })
    );

    if (!r2Resp.Body) {
      return NextResponse.json({ error: 'EMPTY_R2_OBJECT' }, { status: 404 });
    }

    const bytes = await r2Resp.Body.transformToByteArray();
    const slugLabel = eventRel?.slug || 'kuma';
    const filename = `kuma-${slugLabel}-${photo.id.slice(0, 8)}.jpg`;

    const respHeaders = new Headers();
    respHeaders.set('Content-Type', r2Resp.ContentType || 'image/jpeg');
    respHeaders.set('Cache-Control', 'private, no-store');
    if (isDownload) {
      respHeaders.set('Content-Disposition', `attachment; filename="${filename}"`);
    }

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: respHeaders,
    });
  } catch (err) {
    console.error('Photo stream proxy error:', err);
    return NextResponse.json({ error: 'STREAM_FAILED' }, { status: 500 });
  }
}