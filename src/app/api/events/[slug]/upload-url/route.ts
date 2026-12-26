import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { computeEventStatus, normalizeAlbumAccessMode } from '@/lib/kuma-events';
import { EVENT_DURATION_CONFIG } from '@/lib/kuma-pricing';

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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { slug } = await params;
    const contentType = req.headers.get('content-type') || '';

    const bucketName = cleanEnvValue(process.env.R2_BUCKET_NAME);
    if (!bucketName || !cleanEnvValue(process.env.R2_ACCOUNT_ID)) {
      return NextResponse.json(
        { error: 'Konfigurasi penyimpanan R2 belum lengkap di server.' },
        { status: 500 }
      );
    }

    // Mode 1: JSON Ticket -> klaim slot & buat 2 Pre-signed PUT URL (mendukung Master HD 2-5MB+)
    if (contentType.includes('application/json')) {
      const body = await req.json();
      const eventId = String(body.eventId || '').trim();
      const sessionToken = String(body.sessionToken || '').trim();
      const photoId = String(body.photoId || '').trim();
      const activePreset = String(body.filterUsed || 'ginger').trim() || 'ginger';
      const rawGuestName = String(body.guestName || '').trim();
      const cleanGuestName = rawGuestName ? rawGuestName.slice(0, 40) : null;

      if (!slug || !eventId || !sessionToken || !photoId) {
        return NextResponse.json({ error: 'Data foto tidak lengkap.' }, { status: 400 });
      }

      const { data: guardEvent } = await supabaseAdmin
        .from('events')
        .select('id, event_date, expires_at, album_access_mode, tz_offset_minutes')
        .eq('id', eventId)
        .eq('slug', slug)
        .maybeSingle();

      if (!guardEvent) {
        return NextResponse.json(
          { error: 'Acara tidak ditemukan.' },
          { status: 404 }
        );
      }

      const guardMode = normalizeAlbumAccessMode(
        typeof guardEvent.album_access_mode === 'string'
          ? guardEvent.album_access_mode
          : null
      );
      const guardTz =
        typeof guardEvent.tz_offset_minutes === 'number'
          ? guardEvent.tz_offset_minutes
          : EVENT_DURATION_CONFIG.defaultTzOffsetMinutes;
      const guardStatus = computeEventStatus({
        accessMode: guardMode,
        eventDateYmd:
          typeof guardEvent.event_date === 'string'
            ? guardEvent.event_date.slice(0, 10)
            : null,
        expiresAtIso:
          typeof guardEvent.expires_at === 'string'
            ? guardEvent.expires_at
            : null,
        tzOffsetMinutes: guardTz,
      });

      if (!guardStatus.isOpen) {
        const isPaused = guardMode === 'force_closed' || guardStatus.status === 'scheduled';
        return NextResponse.json(
          {
            error:
              guardStatus.status === 'expired'
                ? 'Masa simpan galeri acara ini sudah berakhir.'
                : guardMode === 'force_closed'
                ? 'Kamera sedang ditutup sementara oleh penyelenggara acara.'
                : guardStatus.status === 'scheduled'
                ? 'Kamera acara ini belum dibuka.'
                : 'Masa memotret acara ini sudah selesai.',
          },
          { status: isPaused ? 423 : 403 }
        );
      }

      const { data, error } = await supabaseAdmin.rpc('claim_shot_slot', {
        p_event_id: eventId,
        p_session_token: sessionToken,
        p_photo_id: photoId,
        p_filter_used: activePreset,
      });

      if (error || !data?.ok) {
        return NextResponse.json(
          { error: data?.error || 'Kuota jepretan habis atau acara berakhir.' },
          { status: 403 }
        );
      }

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

      const r2 = getR2Client();
      const [originalUploadUrl, previewUploadUrl] = await Promise.all([
        getSignedUrl(
          r2,
          new PutObjectCommand({
            Bucket: bucketName,
            Key: data.original_key,
            ContentType: 'image/jpeg',
          }),
          { expiresIn: 900 }
        ),
        getSignedUrl(
          r2,
          new PutObjectCommand({
            Bucket: bucketName,
            Key: data.preview_key,
            ContentType: 'image/jpeg',
          }),
          { expiresIn: 900 }
        ),
      ]);

      return NextResponse.json({
        ok: true,
        originalUploadUrl,
        previewUploadUrl,
        remainingShots: data.remaining_shots,
      });
    }

    // Mode 2: Fallback FormData (bila browser memblokir PUT langsung ke R2)
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const eventId = String(formData.get('eventId') || '').trim();
      const sessionToken = String(formData.get('sessionToken') || '').trim();
      const photoId = String(formData.get('photoId') || '').trim();
      const activePreset = String(formData.get('filterUsed') || 'ginger').trim() || 'ginger';
      const rawGuestName = String(formData.get('guestName') || '').trim();
      const cleanGuestName = rawGuestName ? rawGuestName.slice(0, 40) : null;
      const originalFile = formData.get('originalFile') as File | null;
      const previewFile = formData.get('previewFile') as File | null;

      if (!slug || !eventId || !sessionToken || !photoId || !originalFile) {
        return NextResponse.json({ error: 'Data foto tidak lengkap.' }, { status: 400 });
      }

      const { data: guardEvent } = await supabaseAdmin
        .from('events')
        .select('id, event_date, expires_at, album_access_mode, tz_offset_minutes')
        .eq('id', eventId)
        .eq('slug', slug)
        .maybeSingle();

      if (!guardEvent) {
        return NextResponse.json(
          { error: 'Acara tidak ditemukan.' },
          { status: 404 }
        );
      }

      const guardMode = normalizeAlbumAccessMode(
        typeof guardEvent.album_access_mode === 'string'
          ? guardEvent.album_access_mode
          : null
      );
      const guardTz =
        typeof guardEvent.tz_offset_minutes === 'number'
          ? guardEvent.tz_offset_minutes
          : EVENT_DURATION_CONFIG.defaultTzOffsetMinutes;
      const guardStatus = computeEventStatus({
        accessMode: guardMode,
        eventDateYmd:
          typeof guardEvent.event_date === 'string'
            ? guardEvent.event_date.slice(0, 10)
            : null,
        expiresAtIso:
          typeof guardEvent.expires_at === 'string'
            ? guardEvent.expires_at
            : null,
        tzOffsetMinutes: guardTz,
      });

      if (!guardStatus.isOpen) {
        const isPaused = guardMode === 'force_closed' || guardStatus.status === 'scheduled';
        return NextResponse.json(
          {
            error:
              guardStatus.status === 'expired'
                ? 'Masa simpan galeri acara ini sudah berakhir.'
                : guardMode === 'force_closed'
                ? 'Kamera sedang ditutup sementara oleh penyelenggara acara.'
                : guardStatus.status === 'scheduled'
                ? 'Kamera acara ini belum dibuka.'
                : 'Masa memotret acara ini sudah selesai.',
          },
          { status: isPaused ? 423 : 403 }
        );
      }

      const { data, error } = await supabaseAdmin.rpc('claim_shot_slot', {
        p_event_id: eventId,
        p_session_token: sessionToken,
        p_photo_id: photoId,
        p_filter_used: activePreset,
      });

      if (error || !data?.ok) {
        return NextResponse.json(
          { error: data?.error || 'Kuota jepretan habis.' },
          { status: 403 }
        );
      }

      try {
        const r2 = getR2Client();
        const origBuffer = Buffer.from(await originalFile.arrayBuffer());
        const prevBuffer = previewFile
          ? Buffer.from(await previewFile.arrayBuffer())
          : origBuffer;

        await Promise.all([
          r2.send(
            new PutObjectCommand({
              Bucket: bucketName,
              Key: data.original_key,
              Body: origBuffer,
              ContentType: 'image/jpeg',
            })
          ),
          r2.send(
            new PutObjectCommand({
              Bucket: bucketName,
              Key: data.preview_key,
              Body: prevBuffer,
              ContentType: 'image/jpeg',
            })
          ),
        ]);
      } catch (r2Err) {
        await supabaseAdmin.from('photos').delete().eq('id', photoId);
        console.error('Fallback R2 PutObject error:', r2Err);
        return NextResponse.json(
          { error: 'Gagal menyimpan file ke R2.' },
          { status: 502 }
        );
      }

      await supabaseAdmin
        .from('photos')
        .update({
          preset: activePreset,
          ...(cleanGuestName ? { guest_name: cleanGuestName } : {}),
        })
        .eq('id', photoId);

      return NextResponse.json({
        ok: true,
        remainingShots: data.remaining_shots,
      });
    }

    return NextResponse.json({ error: 'Format tidak didukung.' }, { status: 400 });
  } catch (err) {
    console.error('Upload API error:', err);
    return NextResponse.json({ error: 'Gagal memproses unggah foto.' }, { status: 500 });
  }
}

// Endpoint untuk menghapus slot foto bila PUT R2 dari browser gagal total (wajib cocok dengan sessionToken pemilik)
export async function DELETE(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const photoId = req.nextUrl.searchParams.get('photoId') || '';
    const sessionToken =
      req.nextUrl.searchParams.get('sessionToken') ||
      req.headers.get('x-session-token') ||
      '';

    if (!photoId || !sessionToken) {
      return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { data: photo } = await supabaseAdmin
      .from('photos')
      .select('id, guest_session_id')
      .eq('id', photoId)
      .maybeSingle();

    if (!photo?.guest_session_id) {
      return NextResponse.json({ ok: false, error: 'NOT_FOUND' }, { status: 404 });
    }

    const { data: guestRow } = await supabaseAdmin
      .from('guest_sessions')
      .select('id')
      .eq('id', photo.guest_session_id)
      .eq('session_token', sessionToken)
      .maybeSingle();

    if (!guestRow) {
      return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });
    }

    await supabaseAdmin.from('photos').delete().eq('id', photoId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}