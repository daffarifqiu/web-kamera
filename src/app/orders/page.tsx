import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import {
  createSupabaseAdmin,
  getHostEvents,
  mapLegacyTierToGuestTierId,
} from '@/lib/kuma-events';
import { getGuestTierById } from '@/lib/kuma-pricing';
import { AppHeader } from '@/components/workspace/AppHeader';
import { AppFooter } from '@/components/workspace/AppFooter';
import {
  OrdersClient,
  type HostOrderItem,
} from '@/components/workspace/OrdersClient';

export const dynamic = 'force-dynamic';

interface RawPaymentRow {
  order_id: string;
  event_id: string | null;
  package_tier: string | null;
  amount: number | null;
  status: string | null;
  payment_method: string | null;
  created_at?: string | null;
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message || '').toLowerCase();
  return msg.includes('does not exist') || msg.includes('schema cache');
}

export default async function OrdersPage() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session?.user) {
    redirect('/login?next=/orders');
  }

  const user = session.user as {
    id: string;
    name?: string | null;
    email: string;
    role?: string | null;
    emailVerified?: boolean;
  };

  if (!user.emailVerified) {
    redirect('/login?verify=pending');
  }

  const { events, error: eventsError } = await getHostEvents({
    id: user.id,
    email: user.email,
  });

  const eventMap = new Map(events.map((ev) => [ev.id, ev]));
  const eventIds = events.map((ev) => ev.id);

  let orders: HostOrderItem[] = [];
  let loadError: string | null = eventsError;

  if (!loadError && eventIds.length > 0) {
    const supabaseAdmin = createSupabaseAdmin();
    if (!supabaseAdmin) {
      loadError = 'Konfigurasi database server belum lengkap.';
    } else {
      const primaryRes = await supabaseAdmin
        .from('payments')
        .select(
          'order_id, event_id, package_tier, amount, status, payment_method, created_at'
        )
        .in('event_id', eventIds)
        .order('created_at', { ascending: false });

      let rows: RawPaymentRow[] = [];

      if (primaryRes.error && isMissingColumnError(primaryRes.error)) {
        const fallbackRes = await supabaseAdmin
          .from('payments')
          .select('order_id, event_id, package_tier, amount, status, payment_method')
          .in('event_id', eventIds);

        if (fallbackRes.error) {
          loadError =
            fallbackRes.error.message || 'Gagal memuat riwayat pesanan.';
        } else {
          rows = (fallbackRes.data as unknown as RawPaymentRow[]) || [];
        }
      } else if (primaryRes.error) {
        loadError = primaryRes.error.message || 'Gagal memuat riwayat pesanan.';
      } else {
        rows = (primaryRes.data as unknown as RawPaymentRow[]) || [];
      }

      if (!loadError) {
        orders = rows.map((row) => {
          const ev = row.event_id ? eventMap.get(row.event_id) : undefined;
          const rawTier = (row.package_tier || '').trim();
          const hasUnlimitedAddon = rawTier.endsWith('_unlimited');
          const cleanTier = hasUnlimitedAddon
            ? rawTier.replace(/_unlimited$/, '')
            : rawTier;
          const tierInfo = getGuestTierById(
            mapLegacyTierToGuestTierId(cleanTier, ev?.maxGuests)
          );

          return {
            orderId: row.order_id,
            eventId: row.event_id,
            eventSlug: ev?.slug ?? null,
            eventTitle: ev?.title || 'Acara kuma.',
            packageLabel: tierInfo.label,
            hasUnlimitedAddon,
            amount: Number(row.amount || 0),
            statusRaw: row.status || 'pending',
            paymentMethod: row.payment_method || 'qris',
            createdAt: row.created_at ?? null,
          };
        });
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] transition-colors">
      <AppHeader
        user={{ name: user.name, email: user.email, role: user.role }}
        activeNav="order"
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <OrdersClient initialOrders={orders} loadError={loadError} />
      </main>

      <AppFooter />
    </div>
  );
}