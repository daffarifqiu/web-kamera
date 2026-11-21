// Lokasi: src/app/api/cron/cleanup/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, DeleteObjectsCommand } from '@aws-sdk/client-s3';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

export async function GET(req: NextRequest) {
  try {
    // 1. Verifikasi Bearer Token CRON_SECRET dari Vercel Cron
    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'UNAUTHORIZED_CRON' }, { status: 401 });
    }

    const nowIso = new Date().toISOString();

    // 2. Cari semua acara yang masa aktifnya sudah habis
    const { data: expiredEvents, error: eventsError } = await supabaseAdmin
      .from('events')
      .select('id, slug, title')
      .lt('expires_at', nowIso);

    if (eventsError) {
      return NextResponse.json(
        { error: 'FAILED_FETCH_EXPIRED_EVENTS' },
        { status: 500 }
      );
    }

    if (!expiredEvents || expiredEvents.length === 0) {
      return NextResponse.json({
        ok: true,
        message: 'Tidak ada acara kedaluwarsa saat ini.',
        deletedPhotos: 0,
        deletedR2Objects: 0,
      });
    }

    const expiredEventIds = expiredEvents.map((ev) => ev.id);

    // 3. Ambil semua foto yang masih tersimpan pada acara-acara kedaluwarsa tersebut
    const { data: expiredPhotos, error: photosError } = await supabaseAdmin
      .from('photos')
      .select('id, r2_object_key, r2_preview_key')
      .in('event_id', expiredEventIds);

    if (photosError) {
      return NextResponse.json(
        { error: 'FAILED_FETCH_EXPIRED_PHOTOS' },
        { status: 500 }
      );
    }

    if (!expiredPhotos || expiredPhotos.length === 0) {
      return NextResponse.json({
        ok: true,
        message: 'Semua foto acara kedaluwarsa sudah bersih sebelumnya.',
        deletedPhotos: 0,
        deletedR2Objects: 0,
      });
    }

    // 4. Kumpulkan seluruh key R2 (Original HD + Preview) tanpa duplikat
    const uniqueKeys = new Set<string>();
    for (const photo of expiredPhotos) {
      if (photo.r2_object_key) uniqueKeys.add(photo.r2_object_key);
      if (photo.r2_preview_key) uniqueKeys.add(photo.r2_preview_key);
    }

    const allKeys = Array.from(uniqueKeys);
    const BATCH_SIZE = 1000;

    for (let i = 0; i < allKeys.length; i += BATCH_SIZE) {
      const chunk = allKeys.slice(i, i + BATCH_SIZE);
      await r2Client.send(
        new DeleteObjectsCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Delete: {
            Objects: chunk.map((Key) => ({ Key })),
            Quiet: true,
          },
        })
      );
    }

    // 5. Hapus record foto dari tabel photos
    const photoIds = expiredPhotos.map((p) => p.id);
    const { error: deleteDbError } = await supabaseAdmin
      .from('photos')
      .delete()
      .in('id', photoIds);

    if (deleteDbError) {
      await supabaseAdmin.from('system_logs').insert({
        level: 'error',
        source: 'cron-cleanup',
        message: 'File R2 terhapus, namun gagal menghapus baris di tabel photos',
        metadata: { error: deleteDbError.message, count: photoIds.length },
      });
      return NextResponse.json({ error: 'FAILED_DELETE_DB_PHOTOS' }, { status: 500 });
    }

    // 6. Catat hasil pembersihan ke system_logs
    await supabaseAdmin.from('system_logs').insert({
      level: 'info',
      source: 'cron-cleanup',
      message: `Pembersihan otomatis selesai: ${photoIds.length} foto (${allKeys.length} file R2) dihapus dari ${expiredEvents.length} acara kedaluwarsa.`,
      metadata: {
        expired_events: expiredEvents.map((e) => e.slug),
        deleted_photos: photoIds.length,
        deleted_r2_objects: allKeys.length,
      },
    });

    return NextResponse.json({
      ok: true,
      expiredEventsCount: expiredEvents.length,
      deletedPhotos: photoIds.length,
      deletedR2Objects: allKeys.length,
    });
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'digest' in err &&
      (err as { digest?: string }).digest === 'NEXT_PRERENDER_INTERRUPTED'
    ) {
      throw err;
    }
    console.error('Cron cleanup error:', err);
    return NextResponse.json({ error: 'CRON_SERVER_ERROR' }, { status: 500 });
  }
}