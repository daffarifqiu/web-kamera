// Lokasi: src/app/api/events/create/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const supabasePublic = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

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
        { error: 'Link acara minimal 3 huruf/angka.' },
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
    const { data: existingEvent } = await supabaseAdmin
      .from('events')
      .select('id')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (existingEvent) {
      return NextResponse.json(
        { error: 'Link kamera ini sudah dipakai acara lain. Silakan ubah nama link.' },
        { status: 409 }
      );
    }

    // 2. Buat akun pengantin baru (langsung aktif tanpa tunggu verifikasi email)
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
        // Jika email sudah terdaftar, cocokkan password agar bisa membuat acara tambahan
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
          { error: 'Gagal membuat akun pengantin. Silakan coba lagi.' },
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

    // 3. Hitung masa aktif Free Trial (berlaku hingga 3 hari setelah tanggal acara)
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
      console.error('Insert event error:', insertError);
      return NextResponse.json(
        { error: 'Gagal menyimpan data acara ke database.' },
        { status: 500 }
      );
    }

    // 5. Catat aktivitas ke system_logs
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
    console.error('Create event API error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    );
  }
}