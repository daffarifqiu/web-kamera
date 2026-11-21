// Lokasi: src/app/api/admin/overview/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

function getSupabaseAdmin(): SupabaseClient {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return createClient(url, key);
}

interface RawEventRow {
  id: string;
  slug: string;
  title: string;
  owner_id: string | null;
  event_date: string | null;
  package_tier: string;
  max_guests: number;
  shots_per_guest: number;
  guest_gallery_mode: string | null;
  expires_at: string;
  created_at: string;
}

interface RawPaymentRow {
  id: string;
  order_id?: string;
  event_id?: string | null;
  package_tier?: string;
  amount?: number;
  gross_amount?: number;
  status?: string;
  payment_method?: string;
  payment_type?: string;
  paid_at?: string | null;
  created_at: string;
}

interface RawLogRow {
  id: string;
  level?: string;
  source?: string;
  message?: string;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

async function verifyAdminAccess(req: NextRequest, supabaseAdmin: SupabaseClient) {
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return { error: 'UNAUTHORIZED', status: 401 };

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user || !user.email) {
    return { error: 'INVALID_TOKEN', status: 401 };
  }

  const allowedEmails = cleanEnvValue(process.env.ADMIN_EMAIL)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (
    allowedEmails.length === 0 ||
    !allowedEmails.includes(user.email.toLowerCase())
  ) {
    return { error: 'FORBIDDEN_NOT_ADMIN', status: 403 };
  }

  return { user };
}

export async function GET(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const authResult = await verifyAdminAccess(req, supabaseAdmin);
    if ('error' in authResult) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const [
      eventsRes,
      paymentsRes,
      logsRes,
      guestSessionsRes,
      photosRes,
      usersRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
      supabaseAdmin
        .from('payments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300),
      supabaseAdmin
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
      supabaseAdmin.from('guest_sessions').select('event_id'),
      supabaseAdmin.from('photos').select('event_id'),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 500 }),
    ]);

    const rawEvents = (eventsRes.data || []) as RawEventRow[];
    const rawPayments = (paymentsRes.data || []) as RawPaymentRow[];
    const rawLogs = (logsRes.data || []) as RawLogRow[];

    const ownerEmailMap = new Map<string, string>();
    for (const u of usersRes.data?.users || []) {
      if (u.id && u.email) {
        ownerEmailMap.set(u.id, u.email);
      }
    }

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

    const eventMap = new Map<string, RawEventRow>();
    const events = rawEvents.map((ev) => {
      eventMap.set(ev.id, ev);
      return {
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        ownerEmail: ev.owner_id ? ownerEmailMap.get(ev.owner_id) || '-' : '-',
        eventDate: ev.event_date,
        packageTier: ev.package_tier,
        maxGuests: ev.max_guests,
        shotsPerGuest: ev.shots_per_guest,
        guestGalleryMode: ev.guest_gallery_mode || 'own_only',
        expiresAt: ev.expires_at,
        createdAt: ev.created_at,
        activeGuests: guestCountMap.get(ev.id) || 0,
        totalPhotos: photoCountMap.get(ev.id) || 0,
      };
    });

    const payments = rawPayments.map((pay) => {
      const linkedEvent = pay.event_id ? eventMap.get(pay.event_id) : undefined;
      const numericAmount = Number(pay.amount ?? pay.gross_amount ?? 0);
      const rawStatus = (pay.status || 'pending').toLowerCase();
      const normalizedStatus =
        rawStatus === 'settlement' || rawStatus === 'capture' || rawStatus === 'paid'
          ? 'paid'
          : rawStatus === 'pending'
          ? 'pending'
          : 'failed';

      return {
        id: pay.id,
        orderId: pay.order_id || pay.id.slice(0, 12).toUpperCase(),
        eventId: pay.event_id || null,
        eventTitle: linkedEvent?.title || 'Acara Tidak Ditemukan',
        eventSlug: linkedEvent?.slug || '-',
        ownerEmail: linkedEvent?.owner_id
          ? ownerEmailMap.get(linkedEvent.owner_id) || '-'
          : '-',
        packageTier: pay.package_tier || linkedEvent?.package_tier || '-',
        amount: numericAmount,
        status: normalizedStatus,
        rawStatus,
        paymentMethod: pay.payment_method || pay.payment_type || 'qris',
        paidAt: pay.paid_at || null,
        createdAt: pay.created_at,
      };
    });

    const logs = rawLogs.map((log) => ({
      id: log.id,
      level: (log.level || 'info').toLowerCase(),
      source: log.source || 'system',
      message: log.message || '',
      metadata: log.metadata || null,
      createdAt: log.created_at,
    }));

    const now = new Date();
    const totalRevenue = payments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + p.amount, 0);

    const paidCount = payments.filter((p) => p.status === 'paid').length;
    const pendingCount = payments.filter((p) => p.status === 'pending').length;
    const activeEventsCount = events.filter((e) => new Date(e.expiresAt) > now).length;
    const totalPhotosCount = (photosRes.data || []).length;
    const totalGuestsCount = (guestSessionsRes.data || []).length;

    return NextResponse.json({
      summary: {
        totalRevenue,
        paidCount,
        pendingCount,
        activeEventsCount,
        totalEventsCount: events.length,
        totalPhotosCount,
        totalGuestsCount,
      },
      events,
      payments,
      logs,
    });
  } catch (err) {
    console.error('Admin overview GET error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const authResult = await verifyAdminAccess(req, supabaseAdmin);
    if ('error' in authResult) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const body = await req.json();
    const { eventId, packageTier, maxGuests, shotsPerGuest, expiresAt } = body;

    if (!eventId || typeof eventId !== 'string') {
      return NextResponse.json({ error: 'INVALID_EVENT_ID' }, { status: 400 });
    }

    const updatePayload: Record<string, string | number> = {};
    if (typeof packageTier === 'string' && packageTier.trim()) {
      updatePayload.package_tier = packageTier.trim();
    }
    if (typeof maxGuests === 'number' && maxGuests > 0) {
      updatePayload.max_guests = Math.floor(maxGuests);
    }
    if (typeof shotsPerGuest === 'number' && shotsPerGuest > 0) {
      updatePayload.shots_per_guest = Math.floor(shotsPerGuest);
    }
    if (typeof expiresAt === 'string' && !Number.isNaN(Date.parse(expiresAt))) {
      updatePayload.expires_at = new Date(expiresAt).toISOString();
    }

    const { error: updateError } = await supabaseAdmin
      .from('events')
      .update(updatePayload)
      .eq('id', eventId);

    if (updateError) {
      return NextResponse.json({ error: 'UPDATE_EVENT_FAILED' }, { status: 500 });
    }

    await supabaseAdmin.from('system_logs').insert({
      level: 'info',
      source: 'admin-override',
      message: `Admin ${authResult.user.email} memperbarui acara ${eventId}`,
      metadata: updatePayload,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Admin overview PATCH error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}