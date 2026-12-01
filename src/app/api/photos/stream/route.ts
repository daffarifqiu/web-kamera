import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';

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
  try {
    const { searchParams } = new URL(req.url);
    const photoId = searchParams.get('id') || '';
    const variant = searchParams.get('variant') || 'preview'; // 'preview' | 'original'
    const isDownload = searchParams.get('download') === '1';

    if (!photoId) {
      return NextResponse.json({ error: 'MISSING_PHOTO_ID' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: photo, error } = await supabaseAdmin
      .from('photos')
      .select('id, r2_object_key, r2_preview_key, event_id, events(slug)')
      .eq('id', photoId)
      .single();

    if (error || !photo) {
      return NextResponse.json({ error: 'PHOTO_NOT_FOUND' }, { status: 404 });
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
    const eventRel = photo.events as unknown as { slug?: string } | null;
    const slugLabel = eventRel?.slug || 'kuma';
    const filename = `kuma-${slugLabel}-${photo.id.slice(0, 8)}.jpg`;

    const headers = new Headers();
    headers.set('Content-Type', r2Resp.ContentType || 'image/jpeg');
    headers.set('Cache-Control', 'private, max-age=3600');
    if (isDownload) {
      headers.set('Content-Disposition', `attachment; filename="${filename}"`);
    }

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error('Photo stream proxy error:', err);
    return NextResponse.json({ error: 'STREAM_FAILED' }, { status: 500 });
  }
}