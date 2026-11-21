// Lokasi: src/app/api/events/create/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const anonKey = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    const serviceRoleKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

    // Validasi format URL Supabase sebelum memanggil SDK
    if (
      !supabaseUrl ||
      !supabaseUrl.startsWith('https://') ||
      supabaseUrl.includes('supabase.com/dashboard')
    ) {
      return NextResponse.json(
        {
          error: `Konfigurasi NEXT_PUBLIC_SUPABASE_URL di Vercel belum tepat (terbaca: "${
            supabaseUrl || 'KOSONG'
          }"). Gunakan Project URL berformat https://xxxx.supabase.co`,
        },
        { status: 500 }
      );
    }

    if (!serviceRoleKey || !anonKey) {
      return NextResponse.json(
        {
          error:
            'SUPABASE_SERVICE_ROLE_KEY atau NEXT_PUBLIC_SUPABASE_ANON_KEY belum terisi di Vercel.',
        },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const supabasePublic = createClient(supabaseUrl, anonKey);

    const body = await req.json();
    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const rawSlug = typeof body.slug === 'string' ? body.slug : rawTitle;
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
    const cleanEmail =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (rawTitle.length < 3) {
      return NextResponse.json(
        { error: 'Judul acara minimal 3 karakter.' },
        { status: 400 }
      );
    }

    const cleanSlug = sanitizeSlug(rawSlug);
    if (cleanSlug.length < 3) {
      return NextResponse.json(
        { error: 'Link acara minimal 3 huruf atau angka.' },
        { status: 400 }
      );
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Masukkan alamat email yang valid.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password minimal 6 karakter.' },
        { status: 400 }
      );
    }

    // 1. Cek apakah slug sudah dipakai acara lain
    const { data: existingEvent, error: slugCheckError } = await supabaseAdmin
      .from('events')
      .select('id')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (slugCheckError) {
      return NextResponse.json(
        { error: `Gagal memeriksa database (${slugCheckError.message}).` },
        { status: 500 }
      );
    }

    if (existingEvent) {
      return NextResponse.json(
        { error: 'Link kamera ini sudah dipakai acara lain. Silakan ubah nama link.' },
        { status: 409 }
      );
    }

    // 2. Buat akun pengantin baru (atau verifikasi jika email sudah terdaftar)
    let ownerId: string | null = null;
    const { data: createdUser, error: createUserError } =
      await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
      });

    if (createdUser?.user) {
      ownerId = createdUser.user.id;
    } else if (createUserError) {
      const msg = createUserError.message.toLowerCase();
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
        const { data: signInData, error: signInError } =
          await supabasePublic.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

        if (signInError || !signInData.user) {
          return NextResponse.json(
            {
              error:
                'Email ini sudah terdaftar. Gunakan password yang sesuai untuk membuat acara baru.',
            },
            { status: 401 }
          );
        }
        ownerId = signInData.user.id;
      } else {
        return NextResponse.json(
          { error: `Gagal membuat akun pengantin: ${createUserError.message}` },
          { status: 500 }
        );
      }
    }

    if (!ownerId) {
      return NextResponse.json(
        { error: 'Gagal memverifikasi akun pemilik acara.' },
        { status: 500 }
      );
    }

    // 3. Hitung masa aktif Free Trial (berlaku hingga H+3 acara)
    const parsedDate = eventDate ? Date.parse(eventDate) : Date.now();
    const baseTimestamp = Number.isNaN(parsedDate)
      ? Date.now()
      : Math.max(Date.now(), parsedDate);
    const expiresAt = new Date(baseTimestamp + 3 * 24 * 60 * 60 * 1000).toISOString();

    // 4. Simpan acara baru dengan paket Free Trial (5 Tamu x 10 Jepretan)
    const { data: newEvent, error: insertError } = await supabaseAdmin
      .from('events')
      .insert({
        owner_id: ownerId,
        slug: cleanSlug,
        title: rawTitle,
        event_date: eventDate || new Date().toISOString().slice(0, 10),
        package_tier: 'trial',
        max_guests: 5,
        shots_per_guest: 10,
        guest_gallery_mode: 'own_only',
        expires_at: expiresAt,
      })
      .select('id, slug, title')
      .single();

    if (insertError || !newEvent) {
      return NextResponse.json(
        { error: `Gagal menyimpan data acara: ${insertError?.message || 'unknown'}` },
        { status: 500 }
      );
    }

    // 5. Catat aktivitas ke system_logs (non-blocking)
    await supabaseAdmin.from('system_logs').insert({
      level: 'info',
      source: 'event-create',
      message: `Acara trial baru dibuat: ${newEvent.title} (/e/${newEvent.slug})`,
      metadata: { event_id: newEvent.id, owner_email: cleanEmail },
    });

    return NextResponse.json({
      ok: true,
      slug: newEvent.slug,
      title: newEvent.title,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      { error: `Terjadi kesalahan pada server: ${detail}` },
      { status: 500 }
    );
  }
}