import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@/lib/auth';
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
    const reqHeaders = await headers();
    const session = await auth.api.getSession({ headers: reqHeaders });

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.' },
        { status: 401 }
      );
    }

    const user = session.user as { id: string; email: string; emailVerified?: boolean };
    if (!user.emailVerified) {
      return NextResponse.json(
        { error: 'Email akun belum diverifikasi. Cek kotak masuk emailmu terlebih dahulu.' },
        { status: 403 }
      );
    }

    const supabaseUrl = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const serviceRoleKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Konfigurasi database belum lengkap di server.' },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const rawSlug = typeof body.slug === 'string' ? body.slug : rawTitle;
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';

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
        : 'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Galeri Kuma.';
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

    const parsedDate = eventDate ? Date.parse(eventDate) : Date.now();
    const baseTimestamp = Number.isNaN(parsedDate)
      ? Date.now()
      : Math.max(Date.now(), parsedDate);
    const expiresAt = new Date(baseTimestamp + 30 * 24 * 60 * 60 * 1000).toISOString();

    const { data: newEvent, error: insertError } = await supabaseAdmin
      .from('events')
      .insert({
        owner_id: user.id,
        owner_email: user.email.toLowerCase(),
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
        { error: process.env.NODE_ENV === 'production' ? 'Gagal menyimpan data acara. Silakan coba lagi.' : `Gagal menyimpan data acara: ${insertError?.message || 'unknown'}` },
        { status: 500 }
      );
    }

    await supabaseAdmin.from('system_logs').insert({
      level: 'info',
      source: 'event-create-wizard',
      message: `Roll baru dibuat via wizard: ${newEvent.title} (/e/${newEvent.slug}) - target ${targetPkg.id}`,
      metadata: {
        event_id: newEvent.id,
        owner_id: user.id,
        owner_email: user.email,
        event_category: eventCategory,
        requested_tier: targetPkg.id,
      },
    });

        // Sambungkan cookie kuma_ref -> referral_attributions (first-touch, best-effort)
    try {
      const refCookie = (req.cookies.get('kuma_ref')?.value || '').trim().toUpperCase();
      const ownerEmail = (user.email || '').trim().toLowerCase();
      if (refCookie && ownerEmail) {
        const { data: codeRow } = await supabaseAdmin
          .from('referral_codes')
          .select('code, owner_id')
          .eq('code', refCookie)
          .maybeSingle();

        if (codeRow?.code && codeRow.owner_id !== user.id) {
          const { data: existingAttr } = await supabaseAdmin
            .from('referral_attributions')
            .select('id')
            .eq('referred_email', ownerEmail)
            .maybeSingle();

          if (!existingAttr?.id) {
            await supabaseAdmin.from('referral_attributions').insert({
              referral_code: codeRow.code,
              referrer_owner_id: codeRow.owner_id,
              referred_user_id: user.id,
              referred_email: ownerEmail,
            });
          }
        }
      }
    } catch {
      // Abaikan bila tabel referral_attributions belum tersedia
    }
return NextResponse.json({
      ok: true,
      slug: newEvent.slug,
      title: newEvent.title,
      authenticated: true,
    });
  } catch (err) {
    const detail = process.env.NODE_ENV === 'production' ? 'Terjadi gangguan pada server.' : (err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      { error: `Terjadi kesalahan pada server: ${detail}` },
      { status: 500 }
    );
  }
}