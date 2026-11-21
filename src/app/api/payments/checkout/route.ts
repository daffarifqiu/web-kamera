// Lokasi: src/app/api/payments/checkout/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

const PACKAGE_CATALOG: Record<
  string,
  { name: string; price: number; maxGuests: number; shotsPerGuest: number; activeDays: number }
> = {
  intimate: {
    name: 'Paket Intimate',
    price: 149000,
    maxGuests: 50,
    shotsPerGuest: 25,
    activeDays: 7,
  },
  grand: {
    name: 'Paket Grand Wedding',
    price: 299000,
    maxGuests: 150,
    shotsPerGuest: 30,
    activeDays: 14,
  },
  unlimited: {
    name: 'Paket Unlimited Event',
    price: 499000,
    maxGuests: 500,
    shotsPerGuest: 50,
    activeDays: 30,
  },
};

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = createClient(
      cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
      cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
    );

    const authHeader = req.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: 'INVALID_TOKEN' }, { status: 401 });
    }

    const body = await req.json();
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const packageTier =
      typeof body.packageTier === 'string' ? body.packageTier.trim().toLowerCase() : '';

    const selectedPlan = PACKAGE_CATALOG[packageTier];
    if (!slug || !selectedPlan) {
      return NextResponse.json(
        { error: 'Pilihan paket tidak valid.' },
        { status: 400 }
      );
    }

    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select('id, owner_id, slug, title')
      .eq('slug', slug)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'Acara tidak ditemukan.' }, { status: 404 });
    }

    if (event.owner_id !== user.id) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY);
    if (!serverKey) {
      return NextResponse.json(
        { error: 'Konfigurasi MIDTRANS_SERVER_KEY belum dipasang di server.' },
        { status: 500 }
      );
    }

    const shortId = event.id.replace(/-/g, '').slice(0, 8).toUpperCase();
    const orderId = `DC-${shortId}-${Date.now()}`;

    const isProd = cleanEnvValue(process.env.MIDTRANS_IS_PRODUCTION) === 'true';
    const midtransUrl = isProd
      ? 'https://api.midtrans.com/v2/charge'
      : 'https://api.sandbox.midtrans.com/v2/charge';

    const basicAuth = Buffer.from(`${serverKey}:`).toString('base64');

    const midtransRes = await fetch(midtransUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        payment_type: 'qris',
        transaction_details: {
          order_id: orderId,
          gross_amount: selectedPlan.price,
        },
        custom_expiry: {
          expiry_duration: 15,
          unit: 'minute',
        },
      }),
    });

    const midtransJson = await midtransRes.json();

    if (!midtransRes.ok || (midtransJson.status_code !== '201' && midtransJson.status_code !== '200')) {
      await supabaseAdmin.from('system_logs').insert({
        level: 'error',
        source: 'midtrans-checkout',
        message: `Gagal membuat QRIS untuk order ${orderId}`,
        metadata: midtransJson,
      });

      return NextResponse.json(
        { error: midtransJson.status_message || 'Gagal membuat kode QRIS Midtrans.' },
        { status: 502 }
      );
    }

    const actions: Array<{ name: string; url: string }> = midtransJson.actions || [];
    const qrAction = actions.find((a) => a.name === 'generate-qr-code');
    const qrImageUrl = qrAction?.url || null;

    const { error: insertPayError } = await supabaseAdmin.from('payments').insert({
      order_id: orderId,
      event_id: event.id,
      package_tier: packageTier,
      amount: selectedPlan.price,
      status: 'pending',
      payment_method: 'qris',
    });

    if (insertPayError) {
      console.error('Insert payment error:', insertPayError);
      return NextResponse.json(
        { error: 'Gagal menyimpan catatan transaksi.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      orderId,
      packageName: selectedPlan.name,
      amount: selectedPlan.price,
      qrImageUrl,
      expiryTime: midtransJson.expiry_time || null,
    });
  } catch (err) {
    console.error('Checkout QRIS API error:', err);
    return NextResponse.json(
      { error: 'Terjadi gangguan pada server pembayaran.' },
      { status: 500 }
    );
  }
}