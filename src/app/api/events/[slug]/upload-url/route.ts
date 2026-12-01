import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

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
  return new S3Client({
    region: 'auto',
    endpoint: `https://${(process.env.R2_ACCOUNT_ID || "").trim().replace(/^["']+|["']+$/g, "").replace(/^https?:\/\//i, "").replace(/\.r2\.cloudflarestorage\.com.*$/i, "")}.r2.cloudflarestorage.com`,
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

    // Mode Baru: Multipart FormData (Upload langsung lewat server -> R2, bebas CORS HP)
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const eventId = String(formData.get('eventId') || '').trim();
      const sessionToken = String(formData.get('sessionToken') || '').trim();
      const photoId = String(formData.get('photoId') || '').trim();
      const activePreset =
        String(formData.get('filterUsed') || 'ginger').trim() || 'ginger';
      const rawGuestName = String(formData.get('guestName') || '').trim();
      const cleanGuestName = rawGuestName ? rawGuestName.slice(0, 40) : null;

      const originalFile = formData.get('originalFile') as File | null;
      const previewFile = formData.get('previewFile') as File | null;

      if (!slug || !eventId || !sessionToken || !photoId || !originalFile) {
        return NextResponse.json(
          { error: 'Data foto tidak lengkap.' },
          { status: 400 }
        );
      }

      const bucketName = cleanEnvValue(process.env.R2_BUCKET_NAME);
      if (!bucketName || !cleanEnvValue(process.env.R2_ACCOUNT_ID)) {
        return NextResponse.json(
          { error: 'Konfigurasi penyimpanan R2 belum lengkap di server.' },
          { status: 500 }
        );
      }

      // 1. Klaim slot jepretan di database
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

      // 2. Unggah Master & Preview langsung dari server ke Cloudflare R2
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
        // Rollback baris foto agar tidak muncul gambar coret jika R2 gagal
        await supabaseAdmin.from('photos').delete().eq('id', photoId);
        console.error('Server R2 PutObject error:', r2Err);
        return NextResponse.json(
          { error: 'Gagal menyimpan file ke penyimpanan R2.' },
          { status: 502 }
        );
      }

      // 3. Simpan nama tamu & preset kuma.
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

      return NextResponse.json({
        ok: true,
        remainingShots: data.remaining_shots,
      });
    }

    return NextResponse.json(
      { error: 'Format permintaan tidak didukung.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('Upload API error:', err);
    return NextResponse.json(
      { error: 'Gagal memproses unggah foto.' },
      { status: 500 }
    );
  }
}