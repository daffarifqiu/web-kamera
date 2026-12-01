import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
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
    const { eventId, sessionToken, photoId, filterUsed, guestName } = await req.json();

    if (!slug || !eventId || !sessionToken || !photoId) {
      return NextResponse.json(
        { error: 'Data sesi foto tidak lengkap' },
        { status: 400 }
      );
    }

    const activePreset =
      typeof filterUsed === 'string' && filterUsed.trim() ? filterUsed.trim() : 'ginger';
    const cleanGuestName =
      typeof guestName === 'string' && guestName.trim()
        ? guestName.trim().slice(0, 40)
        : null;

    // 1. Klaim slot jepretan secara atomik di PostgreSQL
    const { data, error } = await supabaseAdmin.rpc('claim_shot_slot', {
      p_event_id: eventId,
      p_session_token: sessionToken,
      p_photo_id: photoId,
      p_filter_used: activePreset,
    });

    if (error || !data?.ok) {
      return NextResponse.json(
        { error: data?.error || 'Kuota jepretan habis atau acara berakhir' },
        { status: 403 }
      );
    }

    // 2. Simpan metadata nama tamu & preset kuma. ke baris foto
    await supabaseAdmin
      .from('photos')
      .update({
        preset: activePreset,
        ...(cleanGuestName ? { guest_name: cleanGuestName } : {}),
      })
      .eq('id', photoId);

    if (cleanGuestName) {
      await supabaseAdmin
        .from('guest_sessions')
        .update({ guest_name: cleanGuestName })
        .eq('event_id', eventId)
        .eq('session_token', sessionToken);
    }

    // 3. Buat 2 Pre-signed PUT URL (Original HD & Preview Thumbnail)
    const originalCmd = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: data.original_key,
      ContentType: 'image/jpeg',
    });

    const previewCmd = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: data.preview_key,
      ContentType: 'image/jpeg',
    });

    const [originalUploadUrl, previewUploadUrl] = await Promise.all([
      getSignedUrl(r2Client, originalCmd, { expiresIn: 60 }),
      getSignedUrl(r2Client, previewCmd, { expiresIn: 60 }),
    ]);

    return NextResponse.json({
      originalUploadUrl,
      previewUploadUrl,
      remainingShots: data.remaining_shots,
    });
  } catch (err) {
    console.error('Upload URL API error:', err);
    return NextResponse.json(
      { error: 'Gagal memproses izin unggah foto' },
      { status: 500 }
    );
  }
}