import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@/lib/auth';
import {
  KUMA_PACKAGES,
  PackageTierId,
  calculateUpgradeDifference,
} from '../../../../lib/packages';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const user = session.user as { id: string; email: string; role?: string };

    const supabaseAdmin = createClient(
      cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
      cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
    );

    const body = await req.json();
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const incomingTier = body.packageTier || body.targetTier || '';
    const rawTier =
      typeof incomingTier === 'string' ? incomingTier.trim().toLowerCase() : '';

    const validTier = KUMA_PACKAGES.find((p) => p.id === rawTier);
    if (!slug || !validTier || validTier.price <= 0) {
      return NextResponse.json(
        { error: 'Pilihan paket tujuan tidak valid.' },
        { status: 400 }
      );
    }

    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select('id, owner_id, slug, title, package_tier, max_guests, paid_amount')
      .eq('slug', slug)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'Acara tidak ditemukan.' }, { status: 404 });
    }

    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const isAdmin =
      user.role === 'admin' || adminEmails.includes(user.email.toLowerCase());

    if (event.owner_id !== user.id && !isAdmin) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }

    if (validTier.maxGuests <= (event.max_guests || 5)) {
      return NextResponse.json(
        { error: 'Pilih kapasitas tamu yang lebih besar dari paket aktif saat ini.' },
        { status: 400 }
      );
    }

    const { targetPackage, alreadyPaid, amountToPay } = calculateUpgradeDifference(
      event.paid_amount || 0,
      validTier.id as PackageTierId
    );

    if (amountToPay <= 0) {
      return NextResponse.json(
        { error: 'Tidak ada selisih tagihan yang perlu dibayar.' },
        { status: 400 }
      );
    }

    const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY);
    if (!serverKey) {
      return NextResponse.json(
        { error: 'Konfigurasi MIDTRANS_SERVER_KEY belum dipasang di server.' },
        { status: 500 }
      );
    }

    const shortId = event.id.replace(/-/g, '').slice(0, 8).toUpperCase();
    const orderId = `KUMA-${shortId}-${Date.now()}`;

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
          gross_amount: amountToPay,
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
        { error: process.env.NODE_ENV === 'production' ? 'Gagal membuat kode QRIS. Silakan coba beberapa saat lagi.' : (midtransJson.status_message || 'Gagal membuat kode QRIS Midtrans.') },
        { status: 502 }
      );
    }

    const actions: Array<{ name: string; url: string }> = midtransJson.actions || [];
    const qrAction = actions.find((a) => a.name === 'generate-qr-code');
    const qrImageUrl = qrAction?.url || null;

    const { error: insertPayError } = await supabaseAdmin.from('payments').insert({
      order_id: orderId,
      event_id: event.id,
      package_tier: targetPackage.id,
      amount: amountToPay,
      status: 'pending',
      payment_method: 'qris',
    });

    if (insertPayError) {
      return NextResponse.json(
        { error: process.env.NODE_ENV === 'production' ? 'Gagal memproses transaksi. Silakan coba lagi.' : `Gagal menyimpan catatan transaksi: ${insertPayError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      orderId,
      packageName: targetPackage.name,
      targetPrice: targetPackage.price,
      alreadyPaid,
      amount: amountToPay,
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