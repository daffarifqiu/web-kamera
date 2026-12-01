import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getPackageById } from '@/lib/packages';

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

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      return NextResponse.json(
        { error: 'Konfigurasi Supabase belum lengkap di server.' },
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

    const eventCategory =
      typeof body.eventCategory === 'string' && body.eventCategory.trim()
        ? body.eventCategory.trim()
        : 'wedding';
    const revealMode =
      typeof body.revealMode === 'string' && body.revealMode.trim()
        ? body.revealMode.trim()
        : 'live';
    const revealAt =
      typeof body.revealAt === 'string' && body.revealAt.trim()
        ? body.revealAt.trim()
        : null;
    const lockedPreset =
      typeof body.lockedPreset === 'string' && body.lockedPreset.trim()
        ? body.lockedPreset.trim()
        : null;
    const frameTheme =
      typeof body.frameTheme === 'string' && body.frameTheme.trim()
        ? body.frameTheme.trim()
        : 'paper';
    const tableCardLabel =
      typeof body.tableCardLabel === 'string' && body.tableCardLabel.trim()
        ? body.tableCardLabel.trim().slice(0, 40)
        : 'MEJA TAMU';
    const tableCardMessage =
      typeof body.tableCardMessage === 'string' && body.tableCardMessage.trim()
        ? body.tableCardMessage.trim().slice(0, 180)
        : 'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Kuma Vault.';
    const guestGalleryMode =
      body.guestGalleryMode === 'all_photos' ? 'all_photos' : 'own_only';

    const requestedTier =
      typeof body.packageTier === 'string' && body.packageTier.trim()
        ? body.packageTier.trim()
        : 'trial_5';
    const targetPkg = getPackageById(requestedTier);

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
        { error: 'Masukkan alamat email host yang valid.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password minimal 6 karakter.' },
        { status: 400 }
      );
    }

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
          { error: `Gagal membuat akun: ${createUserError.message}` },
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

    // Dapatkan access_token sesi agar wizard bisa langsung membuka checkout QRIS jika user memilih bayar
    const { data: sessionLogin } = await supabasePublic.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    const accessToken = sessionLogin?.session?.access_token || null;

    const parsedDate = eventDate ? Date.parse(eventDate) : Date.now();
    const baseTimestamp = Number.isNaN(parsedDate)
      ? Date.now()
      : Math.max(Date.now(), parsedDate);
    // Semua acara dibuat mulai sebagai trial_5 aktif terlebih dahulu; jika user bayar QRIS di langkah 10, webhook/checkout akan otomatis upgrade ke paket pilihan
    const expiresAt = new Date(baseTimestamp + 30 * 24 * 60 * 60 * 1000).toISOString();

    const { data: newEvent, error: insertError } = await supabaseAdmin
      .from('events')
      .insert({
        owner_id: ownerId,
        slug: cleanSlug,
        title: rawTitle,
        event_date: eventDate || new Date().toISOString().slice(0, 10),
        event_category: eventCategory,
        reveal_mode: revealMode,
        reveal_at: revealAt,
        locked_preset: lockedPreset,
        frame_theme: frameTheme,
        table_card_label: tableCardLabel,
        table_card_message: tableCardMessage,
        package_tier: 'trial_5',
        max_guests: 5,
        shots_per_guest: 24,
        paid_amount: 0,
        guest_gallery_mode: guestGalleryMode,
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

    await supabaseAdmin.from('system_logs').insert({
      level: 'info',
      source: 'event-create-wizard',
      message: `Roll baru dibuat via wizard: ${newEvent.title} (/e/${newEvent.slug}) - target ${targetPkg.id}`,
      metadata: {
        event_id: newEvent.id,
        owner_email: cleanEmail,
        event_category: eventCategory,
        requested_tier: targetPkg.id,
      },
    });

    return NextResponse.json({
      ok: true,
      slug: newEvent.slug,
      title: newEvent.title,
      accessToken,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      { error: `Terjadi kesalahan pada server: ${detail}` },
      { status: 500 }
    );
  }
}