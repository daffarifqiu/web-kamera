import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { S3Client, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { Pool } from 'pg';
import { auth } from '@/lib/auth';
import { KUMA_PACKAGES } from '@/lib/packages';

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

function getSupabaseAdmin(): SupabaseClient {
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

async function ensureFounderTables() {
  try {
    await pool.query(`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS phone TEXT`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "kuma_package_prices" (
        package_id TEXT PRIMARY KEY,
        price INTEGER NOT NULL,
        original_price INTEGER,
        discount_badge TEXT,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "kuma_promos" (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        discount_type TEXT NOT NULL DEFAULT 'percent',
        discount_value INTEGER NOT NULL DEFAULT 0,
        min_guests INTEGER DEFAULT 0,
        starts_at TIMESTAMPTZ NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        usage_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  } catch (err) {
    console.warn('ensureFounderTables notice:', err);
  }
}

async function verifyAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.email) {
    return { error: 'UNAUTHORIZED', status: 401 as const };
  }

  const user = session.user as { id: string; email: string; name?: string; role?: string };
  const allowedEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const isAdmin =
    user.role === 'admin' ||
    (allowedEmails.length > 0 && allowedEmails.includes(user.email.toLowerCase()));

  if (!isAdmin) {
    return { error: 'FORBIDDEN_NOT_ADMIN', status: 403 as const };
  }

  return { user };
}

async function writeAuditLog(
  supabaseAdmin: SupabaseClient,
  actorEmail: string,
  action: string,
  metadata?: Record<string, unknown>
) {
  try {
    await pool.query(
      `INSERT INTO "activity_logs" (actor_email, action, ip_address) VALUES ($1, $2, $3)`,
      [actorEmail, action, 'Founder HQ']
    );
  } catch {}

  try {
    await supabaseAdmin.from('system_logs').insert({
      level: 'info',
      source: 'founder-hq',
      message: `${actorEmail}: ${action}`,
      metadata: metadata || null,
    });
  } catch {}
}

export async function GET() {
  try {
    const authCheck = await verifyAdminSession();
    if ('error' in authCheck) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    await ensureFounderTables();
    const supabaseAdmin = getSupabaseAdmin();

    const [
      eventsRes,
      paymentsRes,
      logsRes,
      guestSessionsRes,
      photosRes,
      usersDbRes,
      activityDbRes,
      pricesDbRes,
      promosDbRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      supabaseAdmin
        .from('payments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      supabaseAdmin
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150),
      supabaseAdmin.from('guest_sessions').select('event_id'),
      supabaseAdmin.from('photos').select('event_id'),
      pool.query(
        `SELECT id, name, email, phone, "emailVerified", role, "twoFactorEnabled", "createdAt"
         FROM "user"
         ORDER BY "createdAt" DESC
         LIMIT 500`
      ),
      pool
        .query(
          `SELECT id, actor_email, action, ip_address, created_at
           FROM "activity_logs"
           ORDER BY created_at DESC
           LIMIT 100`
        )
        .catch(() => ({ rows: [] })),
      pool
        .query(`SELECT package_id, price, original_price, discount_badge, updated_at FROM "kuma_package_prices"`)
        .catch(() => ({ rows: [] })),
      pool
        .query(`SELECT * FROM "kuma_promos" ORDER BY created_at DESC LIMIT 100`)
        .catch(() => ({ rows: [] })),
    ]);

    const priceOverrideMap = new Map<
      string,
      { price: number; originalPrice: number | null; discountBadge: string | null }
    >();
    for (const row of pricesDbRes.rows || []) {
      priceOverrideMap.set(String(row.package_id), {
        price: Number(row.price),
        originalPrice: row.original_price !== null ? Number(row.original_price) : null,
        discountBadge: row.discount_badge ? String(row.discount_badge) : null,
      });
    }

    const packages = KUMA_PACKAGES.map((pkg) => {
      const ov = priceOverrideMap.get(pkg.id);
      return {
        ...pkg,
        price: ov ? ov.price : pkg.price,
        originalPrice: ov ? (ov.originalPrice ?? undefined) : pkg.originalPrice,
        discountBadge: ov ? (ov.discountBadge ?? undefined) : pkg.discountBadge,
      };
    });

    const promos = (promosDbRes.rows || []).map((p: Record<string, unknown>) => ({
      id: String(p.id),
      code: String(p.code || ''),
      title: String(p.title || ''),
      discountType: String(p.discount_type || 'percent') as 'percent' | 'fixed',
      discountValue: Number(p.discount_value || 0),
      minGuests: Number(p.min_guests || 0),
      startsAt: p.starts_at ? new Date(String(p.starts_at)).toISOString() : new Date().toISOString(),
      expiresAt: p.expires_at ? new Date(String(p.expires_at)).toISOString() : new Date().toISOString(),
      isActive: Boolean(p.is_active),
      usageCount: Number(p.usage_count || 0),
    }));

    const ownerMap = new Map<string, { email: string; name: string; phone: string }>();
    const clients = (usersDbRes.rows || []).map((u) => {
      const id = String(u.id);
      const email = String(u.email || '');
      const name = String(u.name || 'Host kuma.');
      const phone = String(u.phone || '');
      ownerMap.set(id, { email, name, phone });
      return {
        id,
        name,
        email,
        phone,
        emailVerified: Boolean(u.emailVerified),
        role: String(u.role || 'host'),
        twoFactorEnabled: Boolean(u.twoFactorEnabled),
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
      };
    });

    const guestCountMap = new Map<string, number>();
    for (const row of guestSessionsRes.data || []) {
      if (row.event_id) {
        guestCountMap.set(row.event_id, (guestCountMap.get(row.event_id) || 0) + 1);
      }
    }

    const photoCountMap = new Map<string, number>();
    for (const row of photosRes.data || []) {
      if (row.event_id) {
        photoCountMap.set(row.event_id, (photoCountMap.get(row.event_id) || 0) + 1);
      }
    }

    const eventMap = new Map<string, Record<string, unknown>>();
    const events = (eventsRes.data || []).map((ev: Record<string, unknown>) => {
      const id = String(ev.id);
      eventMap.set(id, ev);
      const ownerId = ev.owner_id ? String(ev.owner_id) : '';
      const ownerInfo = ownerId ? ownerMap.get(ownerId) : undefined;
      const resolvedEmail =
        (ev.owner_email ? String(ev.owner_email) : '') || ownerInfo?.email || '-';

      return {
        id,
        slug: String(ev.slug || ''),
        title: String(ev.title || 'Tanpa Judul'),
        ownerId: ownerId || null,
        ownerName: ownerInfo?.name || 'Host',
        ownerEmail: resolvedEmail,
        ownerPhone: ownerInfo?.phone || '',
        eventDate: ev.event_date ? String(ev.event_date) : null,
        eventCategory: String(ev.event_category || 'wedding'),
        packageTier: String(ev.package_tier || 'trial_5'),
        maxGuests: Number(ev.max_guests || 5),
        shotsPerGuest: Number(ev.shots_per_guest || 24),
        isPaid: Boolean(ev.is_paid),
        paidAmount: Number(ev.paid_amount || 0),
        revealMode: String(ev.reveal_mode || 'live'),
        guestGalleryMode: String(ev.guest_gallery_mode || 'own_only'),
        frameTheme: String(ev.frame_theme || 'paper'),
        expiresAt: String(ev.expires_at || new Date().toISOString()),
        createdAt: String(ev.created_at || new Date().toISOString()),
        activeGuests: guestCountMap.get(id) || 0,
        totalPhotos: photoCountMap.get(id) || 0,
      };
    });

    const payments = (paymentsRes.data || []).map((pay: Record<string, unknown>) => {
      const eventId = pay.event_id ? String(pay.event_id) : null;
      const linkedEvent = eventId ? eventMap.get(eventId) : undefined;
      const numericAmount = Number(pay.amount ?? 0);
      const rawStatus = String(pay.status || 'pending').toLowerCase();
      const normalizedStatus =
        rawStatus === 'settlement' || rawStatus === 'capture' || rawStatus === 'paid'
          ? 'paid'
          : rawStatus === 'pending'
          ? 'pending'
          : 'failed';

      const ownerId = linkedEvent?.owner_id ? String(linkedEvent.owner_id) : '';
      const ownerEmail =
        (linkedEvent?.owner_email ? String(linkedEvent.owner_email) : '') ||
        (ownerId ? ownerMap.get(ownerId)?.email : '') ||
        '-';

      return {
        id: String(pay.id),
        orderId: String(pay.order_id || String(pay.id).slice(0, 12).toUpperCase()),
        eventId,
        eventTitle: linkedEvent?.title ? String(linkedEvent.title) : 'Acara Tidak Ditemukan',
        eventSlug: linkedEvent?.slug ? String(linkedEvent.slug) : '-',
        ownerEmail,
        packageTier: String(pay.package_tier || linkedEvent?.package_tier || '-'),
        amount: numericAmount,
        status: normalizedStatus,
        rawStatus,
        paymentMethod: String(pay.payment_method || 'qris'),
        paidAt: pay.paid_at ? String(pay.paid_at) : null,
        createdAt: String(pay.created_at || new Date().toISOString()),
      };
    });

    const systemLogs = (logsRes.data || []).map((log: Record<string, unknown>) => ({
      id: String(log.id),
      level: String(log.level || 'info').toLowerCase(),
      source: String(log.source || 'system'),
      message: String(log.message || ''),
      metadata: (log.metadata as Record<string, unknown> | null) || null,
      createdAt: String(log.created_at || new Date().toISOString()),
    }));

    const activities = (activityDbRes.rows || []).map((act: Record<string, unknown>) => ({
      id: String(act.id),
      actorEmail: String(act.actor_email || 'System'),
      action: String(act.action || ''),
      ipAddress: String(act.ip_address || '-'),
      createdAt: act.created_at ? new Date(String(act.created_at)).toISOString() : new Date().toISOString(),
    }));

    return NextResponse.json({
      ok: true,
      events,
      payments,
      clients,
      packages,
      promos,
      systemLogs,
      activities,
    });
  } catch (err) {
    console.error('Admin overview GET error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

// POST: Catat Transaksi Manual / Buat Promo Berdurasi Waktu
export async function POST(req: NextRequest) {
  try {
    const authCheck = await verifyAdminSession();
    if ('error' in authCheck) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    await ensureFounderTables();
    const supabaseAdmin = getSupabaseAdmin();
    const body = await req.json();

    // A. Buat Kode Promo dengan Durasi Waktu
    if (body.actionType === 'create_promo') {
      const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const title = String(body.title || '').trim();
      const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
      const discountValue = Math.max(1, Math.round(Number(body.discountValue || 0)));
      const minGuests = Math.max(0, Math.round(Number(body.minGuests || 0)));
      const startsAt = body.startsAt ? new Date(String(body.startsAt)) : new Date();
      const expiresAt = body.expiresAt
        ? new Date(String(body.expiresAt))
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      if (!code || !title || Number.isNaN(startsAt.getTime()) || Number.isNaN(expiresAt.getTime())) {
        return NextResponse.json({ error: 'Data promo belum lengkap.' }, { status: 400 });
      }
      if (expiresAt <= startsAt) {
        return NextResponse.json(
          { error: 'Waktu berakhir promo harus lebih lambat dari waktu mulai.' },
          { status: 400 }
        );
      }

      const promoId = `promo_${Date.now().toString(36)}`;
      await pool.query(
        `INSERT INTO "kuma_promos" (id, code, title, discount_type, discount_value, min_guests, starts_at, expires_at, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
        [promoId, code, title, discountType, discountValue, minGuests, startsAt.toISOString(), expiresAt.toISOString()]
      );

      await writeAuditLog(
        supabaseAdmin,
        authCheck.user.email,
        `Membuat promo ${code} (${discountType === 'percent' ? `${discountValue}%` : `Rp ${discountValue.toLocaleString('id-ID')}`}) berlaku s/d ${expiresAt.toLocaleDateString('id-ID')}`,
        { promoId, code, discountType, discountValue }
      );

      return NextResponse.json({ ok: true, promoId });
    }

    // B. Catat Transaksi Manual / Paket Komplimen & Aktifkan Paket Event
    const eventId = String(body.eventId || '').trim();
    const packageTier = String(body.packageTier || '').trim();
    const maxGuests = Number(body.maxGuests || 0);
    const amount = Math.max(0, Math.round(Number(body.amount || 0)));
    const paymentMethod = String(body.paymentMethod || 'manual_transfer').trim();
    const note = String(body.note || '').trim().slice(0, 80);

    if (!eventId || !packageTier || maxGuests <= 0) {
      return NextResponse.json({ error: 'Data transaksi tidak lengkap.' }, { status: 400 });
    }

    const { data: ev, error: evErr } = await supabaseAdmin
      .from('events')
      .select('id, title, slug, paid_amount, expires_at')
      .eq('id', eventId)
      .single();

    if (evErr || !ev) {
      return NextResponse.json({ error: 'Acara tidak ditemukan.' }, { status: 404 });
    }

    const prefix = amount === 0 ? 'KUMA-COMP' : 'KUMA-MAN';
    const orderId = `${prefix}-${Date.now().toString(36).toUpperCase()}`;
    const nowIso = new Date().toISOString();

    const { error: payErr } = await supabaseAdmin.from('payments').insert({
      order_id: orderId,
      event_id: eventId,
      package_tier: packageTier,
      amount,
      status: 'settlement',
      payment_method: note ? `${paymentMethod} (${note})` : paymentMethod,
      paid_at: nowIso,
    });

    if (payErr) {
      return NextResponse.json({ error: 'Gagal mencatat transaksi ke database.' }, { status: 500 });
    }

    const oneYearFromNow = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    const currentExpiry = ev.expires_at ? new Date(ev.expires_at) : new Date(0);
    const nextExpiry = currentExpiry > oneYearFromNow ? currentExpiry : oneYearFromNow;

    const newPaidAmount = Number(ev.paid_amount || 0) + amount;
    await supabaseAdmin
      .from('events')
      .update({
        package_tier: packageTier,
        max_guests: Math.floor(maxGuests),
        is_paid: true,
        paid_amount: newPaidAmount,
        expires_at: nextExpiry.toISOString(),
      })
      .eq('id', eventId);

    await writeAuditLog(
      supabaseAdmin,
      authCheck.user.email,
      `Mencatat ${amount === 0 ? 'komplimen' : `transaksi Rp ${amount.toLocaleString('id-ID')}`} (${packageTier}) untuk ${ev.title}`,
      { eventId, orderId, packageTier, amount, paymentMethod }
    );

    return NextResponse.json({ ok: true, orderId });
  } catch (err) {
    console.error('Admin overview POST error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

// PATCH: Owner Superpowers (Ubah Email/HP User, Ubah Harga Paket, Toggle Promo, Override Event)
export async function PATCH(req: NextRequest) {
  try {
    const authCheck = await verifyAdminSession();
    if ('error' in authCheck) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    await ensureFounderTables();
    const supabaseAdmin = getSupabaseAdmin();
    const body = await req.json();
    const actionType = String(body.actionType || 'update_event');

    // A. Override Status Transaksi
    if (actionType === 'update_payment') {
      const paymentId = String(body.paymentId || '').trim();
      const nextStatus = String(body.status || '').trim();
      if (!paymentId || !['settlement', 'failed'].includes(nextStatus)) {
        return NextResponse.json({ error: 'Parameter transaksi tidak valid.' }, { status: 400 });
      }

      const { data: pay, error: payFetchErr } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('id', paymentId)
        .single();

      if (payFetchErr || !pay) {
        return NextResponse.json({ error: 'Transaksi tidak ditemukan.' }, { status: 404 });
      }

      const nowIso = new Date().toISOString();
      await supabaseAdmin
        .from('payments')
        .update({
          status: nextStatus,
          ...(nextStatus === 'settlement' ? { paid_at: nowIso } : {}),
        })
        .eq('id', paymentId);

      if (nextStatus === 'settlement' && pay.event_id) {
        const { data: ev } = await supabaseAdmin
          .from('events')
          .select('id, paid_amount, max_guests')
          .eq('id', pay.event_id)
          .maybeSingle();

        if (ev) {
          const tierMatch = String(pay.package_tier || '').match(/(\d+)/);
          const inferredGuests = tierMatch ? Number(tierMatch[1]) : ev.max_guests;
          await supabaseAdmin
            .from('events')
            .update({
              package_tier: pay.package_tier || undefined,
              max_guests: Math.max(Number(ev.max_guests || 5), inferredGuests),
              is_paid: true,
              paid_amount: Number(ev.paid_amount || 0) + Number(pay.amount || 0),
              expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            })
            .eq('id', ev.id);
        }
      }

      await writeAuditLog(
        supabaseAdmin,
        authCheck.user.email,
        `Mengubah status invoice ${pay.order_id} menjadi ${nextStatus.toUpperCase()}`,
        { paymentId, orderId: pay.order_id, nextStatus }
      );

      return NextResponse.json({ ok: true });
    }

    // B. Ubah Email, Nomor Telepon/WhatsApp, Nama, atau Role User
    if (actionType === 'update_user') {
      const userId = String(body.userId || '').trim();
      const role = body.role ? String(body.role).trim() : undefined;
      const emailVerified =
        typeof body.emailVerified === 'boolean' ? body.emailVerified : undefined;
      const newEmail =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().toLowerCase()
          : undefined;
      const newPhone = typeof body.phone === 'string' ? body.phone.trim() : undefined;
      const newName =
        typeof body.name === 'string' && body.name.trim() ? body.name.trim() : undefined;

      if (!userId) {
        return NextResponse.json({ error: 'User ID tidak valid.' }, { status: 400 });
      }

      if (newEmail) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
          return NextResponse.json({ error: 'Format email baru tidak valid.' }, { status: 400 });
        }
        const dupCheck = await pool.query(
          `SELECT id FROM "user" WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1`,
          [newEmail, userId]
        );
        if (dupCheck.rows.length > 0) {
          return NextResponse.json(
            { error: 'Email tersebut sudah terdaftar pada akun lain.' },
            { status: 409 }
          );
        }
        await pool.query(
          `UPDATE "user" SET email = $1, "emailVerified" = TRUE, "updatedAt" = NOW() WHERE id = $2`,
          [newEmail, userId]
        );
        // Sinkronkan juga ke kolom owner_email di tabel events milik user ini
        await supabaseAdmin
          .from('events')
          .update({ owner_email: newEmail })
          .eq('owner_id', userId);
      }

      if (typeof newPhone === 'string') {
        await pool.query(`UPDATE "user" SET phone = $1, "updatedAt" = NOW() WHERE id = $2`, [
          newPhone || null,
          userId,
        ]);
      }

      if (newName) {
        await pool.query(`UPDATE "user" SET name = $1, "updatedAt" = NOW() WHERE id = $2`, [
          newName,
          userId,
        ]);
      }

      if (role && ['admin', 'host'].includes(role)) {
        await pool.query(`UPDATE "user" SET role = $1, "updatedAt" = NOW() WHERE id = $2`, [
          role,
          userId,
        ]);
      }

      if (typeof emailVerified === 'boolean') {
        await pool.query(
          `UPDATE "user" SET "emailVerified" = $1, "updatedAt" = NOW() WHERE id = $2`,
          [emailVerified, userId]
        );
      }

      await writeAuditLog(
        supabaseAdmin,
        authCheck.user.email,
        `Memperbarui data user ${userId}${newEmail ? ` (email -> ${newEmail})` : ''}${typeof newPhone === 'string' ? ` (HP -> ${newPhone || '-'})` : ''}`,
        { userId, newEmail, newPhone, role }
      );

      return NextResponse.json({ ok: true });
    }

    // C. Ubah Harga Paket dari Dashboard Owner
    if (actionType === 'update_package_price') {
      const packageId = String(body.packageId || '').trim();
      const price = Math.max(0, Math.round(Number(body.price ?? 0)));
      const originalPrice =
        body.originalPrice !== null && body.originalPrice !== '' && Number(body.originalPrice) > 0
          ? Math.round(Number(body.originalPrice))
          : null;
      const discountBadge =
        typeof body.discountBadge === 'string' && body.discountBadge.trim()
          ? body.discountBadge.trim().slice(0, 32)
          : null;

      if (!packageId) {
        return NextResponse.json({ error: 'ID Paket tidak valid.' }, { status: 400 });
      }

      await pool.query(
        `INSERT INTO "kuma_package_prices" (package_id, price, original_price, discount_badge, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (package_id) DO UPDATE SET
           price = EXCLUDED.price,
           original_price = EXCLUDED.original_price,
           discount_badge = EXCLUDED.discount_badge,
           updated_at = NOW()`,
        [packageId, price, originalPrice, discountBadge]
      );

      await writeAuditLog(
        supabaseAdmin,
        authCheck.user.email,
        `Mengubah harga paket ${packageId} menjadi Rp ${price.toLocaleString('id-ID')}`,
        { packageId, price, originalPrice, discountBadge }
      );

      return NextResponse.json({ ok: true });
    }

    // D. Toggle / Hapus Promo
    if (actionType === 'toggle_promo') {
      const promoId = String(body.promoId || '').trim();
      const isActive = Boolean(body.isActive);
      if (!promoId) {
        return NextResponse.json({ error: 'Promo ID tidak valid.' }, { status: 400 });
      }
      await pool.query(`UPDATE "kuma_promos" SET is_active = $1 WHERE id = $2`, [isActive, promoId]);
      await writeAuditLog(
        supabaseAdmin,
        authCheck.user.email,
        `${isActive ? 'Mengaktifkan' : 'Menonaktifkan'} promo ${promoId}`,
        { promoId, isActive }
      );
      return NextResponse.json({ ok: true });
    }

    // E. Edit Superpower Detail Event Klien
    const eventId = String(body.eventId || '').trim();
    if (!eventId) {
      return NextResponse.json({ error: 'INVALID_EVENT_ID' }, { status: 400 });
    }

    const updatePayload: Record<string, string | number | boolean | null> = {};
    if (typeof body.slug === 'string' && body.slug.trim()) {
      const cleanSlug = body.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
      if (!cleanSlug) {
        return NextResponse.json({ error: 'Format link/slug tidak valid.' }, { status: 400 });
      }
      const { data: dupSlug } = await supabaseAdmin
        .from('events')
        .select('id')
        .eq('slug', cleanSlug)
        .neq('id', eventId)
        .maybeSingle();
      if (dupSlug) {
        return NextResponse.json({ error: 'Link /e/' + cleanSlug + ' sudah dipakai acara lain.' }, { status: 409 });
      }
      updatePayload.slug = cleanSlug;
    }
    if (typeof body.title === 'string' && body.title.trim()) {
      updatePayload.title = body.title.trim().slice(0, 120);
    }
    if (typeof body.eventDate === 'string') {
      updatePayload.event_date = body.eventDate.trim() || null;
    }
    if (typeof body.packageTier === 'string' && body.packageTier.trim()) {
      updatePayload.package_tier = body.packageTier.trim();
    }
    if (typeof body.maxGuests === 'number' && body.maxGuests > 0) {
      updatePayload.max_guests = Math.floor(body.maxGuests);
    }
    if (typeof body.shotsPerGuest === 'number' && body.shotsPerGuest > 0) {
      updatePayload.shots_per_guest = Math.floor(body.shotsPerGuest);
    }
    if (typeof body.isPaid === 'boolean') {
      updatePayload.is_paid = body.isPaid;
    }
    if (typeof body.paidAmount === 'number' && body.paidAmount >= 0) {
      updatePayload.paid_amount = Math.round(body.paidAmount);
    }
    if (typeof body.revealMode === 'string' && ['live', 'locked', 'scheduled'].includes(body.revealMode)) {
      updatePayload.reveal_mode = body.revealMode;
    }
    if (typeof body.guestGalleryMode === 'string' && ['own_only', 'all_photos'].includes(body.guestGalleryMode)) {
      updatePayload.guest_gallery_mode = body.guestGalleryMode;
    }
    if (typeof body.expiresAt === 'string' && !Number.isNaN(Date.parse(body.expiresAt))) {
      updatePayload.expires_at = new Date(body.expiresAt).toISOString();
    }

    const { error: updateError } = await supabaseAdmin
      .from('events')
      .update(updatePayload)
      .eq('id', eventId);

    if (updateError) {
      return NextResponse.json({ error: 'UPDATE_EVENT_FAILED' }, { status: 500 });
    }

    await writeAuditLog(
      supabaseAdmin,
      authCheck.user.email,
      `Override konfigurasi event ${eventId}`,
      updatePayload
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Admin overview PATCH error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

// DELETE: Hapus Promo atau Hapus Event Klien Beserta Seluruh Foto di Cloudflare R2
export async function DELETE(req: NextRequest) {
  try {
    const authCheck = await verifyAdminSession();
    if ('error' in authCheck) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const promoId = req.nextUrl.searchParams.get('promoId') || '';
    if (promoId) {
      await ensureFounderTables();
      await pool.query(`DELETE FROM "kuma_promos" WHERE id = $1`, [promoId]);
      const supabaseAdmin = getSupabaseAdmin();
      await writeAuditLog(supabaseAdmin, authCheck.user.email, `Menghapus kode promo ${promoId}`, {
        promoId,
      });
      return NextResponse.json({ ok: true });
    }

    const eventId = req.nextUrl.searchParams.get('eventId') || '';
    if (!eventId) {
      return NextResponse.json({ error: 'MISSING_EVENT_ID' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: ev } = await supabaseAdmin
      .from('events')
      .select('id, title, slug')
      .eq('id', eventId)
      .maybeSingle();

    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const { data: photos } = await supabaseAdmin
      .from('photos')
      .select('r2_object_key, r2_preview_key')
      .eq('event_id', eventId);

    const keys = new Set<string>();
    for (const p of photos || []) {
      if (p.r2_object_key) keys.add(p.r2_object_key);
      if (p.r2_preview_key) keys.add(p.r2_preview_key);
    }

    const allKeys = Array.from(keys);
    if (allKeys.length > 0 && cleanEnvValue(process.env.R2_BUCKET_NAME)) {
      const r2 = getR2Client();
      const bucket = cleanEnvValue(process.env.R2_BUCKET_NAME);
      for (let i = 0; i < allKeys.length; i += 1000) {
        const chunk = allKeys.slice(i, i + 1000);
        await r2.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: {
              Objects: chunk.map((Key) => ({ Key })),
              Quiet: true,
            },
          })
        );
      }
    }

    await supabaseAdmin.from('photos').delete().eq('event_id', eventId);
    await supabaseAdmin.from('guest_sessions').delete().eq('event_id', eventId);
    await supabaseAdmin.from('payments').delete().eq('event_id', eventId);
    await supabaseAdmin.from('events').delete().eq('id', eventId);

    await writeAuditLog(
      supabaseAdmin,
      authCheck.user.email,
      `Menghapus permanen acara "${ev.title}" (/${ev.slug}) beserta ${allKeys.length} file R2`,
      { eventId, slug: ev.slug, deletedR2Objects: allKeys.length }
    );

    return NextResponse.json({ ok: true, deletedR2Objects: allKeys.length });
  } catch (err) {
    console.error('Admin overview DELETE error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}