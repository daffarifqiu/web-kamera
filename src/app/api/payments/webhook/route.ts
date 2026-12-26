import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { getPackageById } from '../../../../lib/packages';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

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
      .select('id, event_id, package_tier, amount, status')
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

      const targetPkg = getPackageById(payment.package_tier);
      if (payment.event_id && targetPkg) {
        const { data: currentEvent } = await supabaseAdmin
          .from('events')
          .select('expires_at, paid_amount')
          .eq('id', payment.event_id)
          .single();

        const currentExpiryMs = currentEvent?.expires_at
          ? new Date(currentEvent.expires_at).getTime()
          : Date.now();
        const baseMs = Math.max(Date.now(), currentExpiryMs);
        const nextExpiresAt = new Date(
          baseMs + 365 * 24 * 60 * 60 * 1000
        ).toISOString();

        const newPaidAmount =
          (Number(currentEvent?.paid_amount) || 0) + (Number(payment.amount) || 0);

        await supabaseAdmin
          .from('events')
          .update({
            package_tier: targetPkg.id,
            max_guests: targetPkg.maxGuests,
            shots_per_guest: targetPkg.shotsPerGuest,
            paid_amount: Math.max(newPaidAmount, targetPkg.price),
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

      // Catat referral_redemptions secara idempotent jika pemilik acara punya atribusi kode referral
      if (payment.event_id && order_id) {
        try {
          const { data: existingRedemption } = await supabaseAdmin
            .from('referral_redemptions')
            .select('id')
            .eq('order_id', String(order_id))
            .maybeSingle();

          if (!existingRedemption?.id) {
            const { data: evOwner } = await supabaseAdmin
              .from('events')
              .select('owner_id, owner_email')
              .eq('id', payment.event_id)
              .maybeSingle();

            const ownerEmail = (evOwner?.owner_email || '').trim().toLowerCase();
            const ownerId = evOwner?.owner_id || null;

            let refCode: string | null = null;
            if (ownerEmail) {
              const { data: attrRow } = await supabaseAdmin
                .from('referral_attributions')
                .select('referral_code')
                .eq('referred_email', ownerEmail)
                .maybeSingle();
              if (attrRow?.referral_code) {
                refCode = String(attrRow.referral_code).trim().toUpperCase();
              }
            }

            if (refCode) {
              const { data: codeRow } = await supabaseAdmin
                .from('referral_codes')
                .select('code, owner_id')
                .eq('code', refCode)
                .maybeSingle();

              if (codeRow?.owner_id && codeRow.owner_id !== ownerId) {
                const paidAmt = Number(payment.amount || gross_amount || 0);
                const rewardAmt = Math.round(paidAmt * 0.1);
                await supabaseAdmin.from('referral_redemptions').insert({
                  referral_code: codeRow.code,
                  referrer_owner_id: codeRow.owner_id,
                  referred_user_id: ownerId,
                  referred_email: ownerEmail || 'unknown@kuma.id',
                  order_id: String(order_id),
                  status: 'credited',
                  reward_amount: rewardAmt,
                });
              }
            }
          }
        } catch {
          // Best-effort: jangan gagalkan webhook bila tabel atribusi belum tersedia
        }
      }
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