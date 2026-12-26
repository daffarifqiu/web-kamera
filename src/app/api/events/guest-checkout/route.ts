import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';
import crypto from 'crypto';
import { auth } from '@/lib/auth';
import { getPackageById, PackageTierId } from '@/lib/packages';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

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

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = body.mode === 'trial' ? 'trial' : 'paid';
    const unlimitedShots = Boolean(body.unlimitedShots);
    const emailInput = String(body.email || '').trim().toLowerCase();
    const title = String(body.title || 'Acara Spesial Kami').trim().slice(0, 100);
    const eventCategory = String(body.eventCategory || 'wedding').trim();
    const eventDate = String(body.eventDate || new Date().toISOString().slice(0, 10)).trim();
    const revealMode = ['live', 'locked', 'scheduled'].includes(body.revealMode)
      ? body.revealMode
      : 'live';
    const revealAt = body.revealAt ? String(body.revealAt) : null;
    const lockedPreset = body.lockedPreset ? String(body.lockedPreset) : null;
    const frameTheme = ['paper', 'terracotta', 'strip35'].includes(body.frameTheme)
      ? body.frameTheme
      : 'paper';
    const guestGalleryMode = ['own_only', 'all_photos'].includes(body.guestGalleryMode)
      ? body.guestGalleryMode
      : 'own_only';
    const tableCardLabel = String(body.tableCardLabel || 'THE WEDDING OF').trim().slice(0, 60);
    const tableCardMessage = String(
      body.tableCardMessage ||
        'Scan QR untuk memotret 24 ekspose analog. Foto terkumpul di Galeri Kuma.'
    )
      .trim()
      .slice(0, 200);

    const reqHeaders = await headers();
    const currentSession = await auth.api.getSession({ headers: reqHeaders });

    let ownerId = currentSession?.user?.id || '';
    let ownerEmail = currentSession?.user?.email?.toLowerCase() || emailInput;
    let setCookiesFromBetterAuth: string[] = [];
    let canEnterDashboardDirectly = Boolean(currentSession?.user?.id);

    if (!ownerId) {
      if (!ownerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
        return NextResponse.json(
          { ok: false, error: 'Masukkan alamat email yang valid untuk tanda terima & akses Vault.' },
          { status: 400 }
        );
      }

      const existing = await pool.query(
        `SELECT id FROM "user" WHERE LOWER(email) = $1 LIMIT 1`,
        [ownerEmail]
      );

      if (existing.rows.length > 0) {
        ownerId = String(existing.rows[0].id);
        canEnterDashboardDirectly = false;
      } else {
        const displayName =
          ownerEmail.split('@')[0].replace(/[^a-zA-Z0-9 ]/g, ' ').trim() || 'Host kuma.';
        const generatedPass = `Kuma#${crypto.randomBytes(12).toString('hex')}99`;

        // 1. Buat akun host melalui API resmi Better Auth
        const signUpRes = await auth.api.signUpEmail({
          body: {
            email: ownerEmail,
            password: generatedPass,
            name: displayName,
          },
          asResponse: true,
        });

        if (!signUpRes.ok) {
          return NextResponse.json(
            { ok: false, error: 'Gagal menyiapkan akun otomatis untuk email ini.' },
            { status: 400 }
          );
        }

        const signUpJson = await signUpRes.json();
        ownerId = String(signUpJson?.user?.id || '');

        // 2. Tandai emailVerified = true karena user mengisi email aktif saat checkout,
        // lalu panggil signInEmail resmi agar Better Auth menerbitkan Set-Cookie sesi penuh!
        if (ownerId) {
          await pool.query(
            `UPDATE "user" SET "emailVerified" = true, "updatedAt" = NOW() WHERE id = $1`,
            [ownerId]
          );

          const signInRes = await auth.api.signInEmail({
            body: {
              email: ownerEmail,
              password: generatedPass,
            },
            asResponse: true,
          });

          if (signInRes.ok) {
            canEnterDashboardDirectly = true;
            const rawSetCookie = signInRes.headers.getSetCookie?.() || [];
            if (rawSetCookie.length > 0) {
              setCookiesFromBetterAuth = rawSetCookie;
            } else {
              const singleCookie = signInRes.headers.get('set-cookie');
              if (singleCookie) setCookiesFromBetterAuth = [singleCookie];
            }
          }
        }
      }
    }

    const supabaseAdmin = getSupabaseAdmin();

    const baseSlug =
      sanitizeSlug(String(body.slug || title)) ||
      `acara-${Date.now().toString(36)}`;
    let finalSlug = baseSlug;
    const { data: slugTaken } = await supabaseAdmin
      .from('events')
      .select('id')
      .eq('slug', finalSlug)
      .maybeSingle();

    if (slugTaken) {
      finalSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    const selectedTierId = (
      mode === 'trial' ? 'trial_5' : String(body.selectedTier || 'pax_50')
    ) as PackageTierId;
    const pkg = getPackageById(selectedTierId);

    const shotsPerGuest = unlimitedShots ? 9999 : pkg.shotsPerGuest || 24;
    const basePrice = mode === 'trial' ? 0 : pkg.price;
    const finalPrice =
      mode === 'trial'
        ? 0
        : unlimitedShots
        ? Math.round(basePrice * 1.35)
        : basePrice;

    const expiresAt =
      mode === 'trial'
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    const { data: createdEvent, error: insertErr } = await supabaseAdmin
      .from('events')
      .insert({
        owner_id: ownerId,
        owner_email: ownerEmail,
        slug: finalSlug,
        title,
        event_date: eventDate || null,
        event_category: eventCategory,
        package_tier: mode === 'trial' ? 'trial_5' : pkg.id,
        max_guests: mode === 'trial' ? 5 : pkg.maxGuests,
        shots_per_guest: shotsPerGuest,
        is_paid: false,
        paid_amount: 0,
        reveal_mode: revealMode,
        reveal_at: revealAt,
        locked_preset: lockedPreset,
        frame_theme: frameTheme,
        guest_gallery_mode: guestGalleryMode,
        table_card_label: tableCardLabel,
        table_card_message: tableCardMessage,
        expires_at: expiresAt,
      })
      .select('id, slug, title')
      .single();

    if (insertErr || !createdEvent) {
      return NextResponse.json(
        { ok: false, error: 'Gagal membuat ruang acara. Silakan coba lagi.' },
        { status: 500 }
      );
    }

    const attachCookies = (res: NextResponse) => {
      for (const c of setCookiesFromBetterAuth) {
        res.headers.append('Set-Cookie', c);
      }
      return res;
    };

    if (mode === 'trial' || finalPrice <= 0) {
      return attachCookies(
        NextResponse.json({
          ok: true,
          mode: 'trial',
          slug: createdEvent.slug,
          canEnterDashboardDirectly,
          email: ownerEmail,
        })
      );
    }

    const orderId = `KUMA-${createdEvent.slug.slice(0, 12).toUpperCase()}-${Date.now()
      .toString(36)
      .toUpperCase()}`;

    await supabaseAdmin.from('payments').insert({
      order_id: orderId,
      event_id: createdEvent.id,
      package_tier: unlimitedShots ? `${pkg.id}_unlimited` : pkg.id,
      amount: finalPrice,
      status: 'pending',
      payment_method: 'qris',
    });

    const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY);
    const isProd = cleanEnvValue(process.env.MIDTRANS_IS_PRODUCTION) === 'true';
    const midtransEndpoint = isProd
      ? 'https://api.midtrans.com/v2/charge'
      : 'https://api.sandbox.midtrans.com/v2/charge';

    let qrImageUrl: string | null = null;
    if (serverKey) {
      const authString = Buffer.from(`${serverKey}:`).toString('base64');
      const chargeRes = await fetch(midtransEndpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Basic ${authString}`,
        },
        body: JSON.stringify({
          payment_type: 'qris',
          transaction_details: {
            order_id: orderId,
            gross_amount: finalPrice,
          },
          customer_details: {
            email: ownerEmail,
            first_name: title,
          },
        }),
      });

      const chargeJson = await chargeRes.json();
      if (Array.isArray(chargeJson.actions)) {
        const qrAction = chargeJson.actions.find(
          (a: { name?: string; url?: string }) =>
            a.name === 'generate-qr-code' || a.name === 'generate-qr-code-v2'
        );
        if (qrAction?.url) {
          qrImageUrl = qrAction.url;
        }
      }
    }

    return attachCookies(
      NextResponse.json({
        ok: true,
        mode: 'paid',
        slug: createdEvent.slug,
        orderId,
        packageName: `${pkg.name}${unlimitedShots ? ' + Unlimited Foto' : ''}`,
        amount: finalPrice,
        qrImageUrl,
        canEnterDashboardDirectly,
        email: ownerEmail,
      })
    );
  } catch (err) {
    console.error('Guest checkout error:', err);
    return NextResponse.json(
      { ok: false, error: 'Terjadi gangguan pada server checkout.' },
      { status: 500 }
    );
  }
}