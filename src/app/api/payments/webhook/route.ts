// Lokasi: src/app/api/payments/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

const TIER_SPECS: Record<
  string,
  { maxGuests: number; shotsPerGuest: number; activeDays: number }
> = {
  intimate: { maxGuests: 50, shotsPerGuest: 25, activeDays: 7 },
  grand: { maxGuests: 150, shotsPerGuest: 30, activeDays: 14 },
  unlimited: { maxGuests: 500, shotsPerGuest: 50, activeDays: 30 },
};

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = createClient(
      cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
      cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
    );

    const payload = await req.json();
    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      payment_type,
    } = payload;

    const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY);
    const expectedSignature = crypto
      .createHash('sha512')
      .update(`${order_id}${status_code}${gross_amount}${serverKey}`)
      .digest('hex');

    if (!signature_key || signature_key !== expectedSignature) {
      await supabaseAdmin.from('system_logs').insert({
        level: 'warn',
        source: 'midtrans-webhook',
        message: `Signature key tidak valid untuk order ${order_id || 'unknown'}`,
        metadata: { order_id, status_code },
      });
      return NextResponse.json({ error: 'INVALID_SIGNATURE' }, { status: 403 });
    }

    const { data: payment, error: findError } = await supabaseAdmin
      .from('payments')
      .select('id, event_id, package_tier, status')
      .eq('order_id', order_id)
      .single();

    if (findError || !payment) {
      return NextResponse.json({ error: 'ORDER_NOT_FOUND' }, { status: 404 });
    }

    if (payment.status === 'paid') {
      return NextResponse.json({ ok: true, message: 'ALREADY_PROCESSED' });
    }

    const isSuccess =
      transaction_status === 'settlement' ||
      (transaction_status === 'capture' && (!fraud_status || fraud_status === 'accept'));

    const isFailed =
      transaction_status === 'deny' ||
      transaction_status === 'cancel' ||
      transaction_status === 'expire' ||
      transaction_status === 'failure';

    if (isSuccess) {
      const nowIso = new Date().toISOString();

      await supabaseAdmin
        .from('payments')
        .update({
          status: 'paid',
          payment_method: payment_type || 'qris',
          paid_at: nowIso,
        })
        .eq('id', payment.id);

      const spec = TIER_SPECS[payment.package_tier];
      if (payment.event_id && spec) {
        const { data: currentEvent } = await supabaseAdmin
          .from('events')
          .select('expires_at')
          .eq('id', payment.event_id)
          .single();

        const currentExpiryMs = currentEvent?.expires_at
          ? new Date(currentEvent.expires_at).getTime()
          : Date.now();
        const baseMs = Math.max(Date.now(), currentExpiryMs);
        const nextExpiresAt = new Date(
          baseMs + spec.activeDays * 24 * 60 * 60 * 1000
        ).toISOString();

        await supabaseAdmin
          .from('events')
          .update({
            package_tier: payment.package_tier,
            max_guests: spec.maxGuests,
            shots_per_guest: spec.shotsPerGuest,
            expires_at: nextExpiresAt,
          })
          .eq('id', payment.event_id);
      }

      await supabaseAdmin.from('system_logs').insert({
        level: 'info',
        source: 'midtrans-webhook',
        message: `Pembayaran LUNAS (${order_id}) — Paket ${payment.package_tier} aktif`,
        metadata: { order_id, event_id: payment.event_id, amount: gross_amount },
      });
    } else if (isFailed) {
      await supabaseAdmin
        .from('payments')
        .update({ status: 'failed' })
        .eq('id', payment.id);

      await supabaseAdmin.from('system_logs').insert({
        level: 'warn',
        source: 'midtrans-webhook',
        message: `Pembayaran gagal/kedaluwarsa (${order_id}): ${transaction_status}`,
        metadata: { order_id, transaction_status },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Midtrans webhook error:', err);
    return NextResponse.json({ error: 'WEBHOOK_SERVER_ERROR' }, { status: 500 });
  }
}