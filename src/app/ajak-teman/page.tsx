import crypto from 'crypto';
import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/kuma-events';
import { AppHeader } from '@/components/workspace/AppHeader';
import { AppFooter } from '@/components/workspace/AppFooter';
import {
  ReferralClient,
  type ReferralHistoryItem,
} from '@/components/workspace/ReferralClient';

export const dynamic = 'force-dynamic';

function maskEmail(raw: string): string {
  const [local, domain] = raw.split('@');
  if (!local || !domain) return '***';
  const head = local.slice(0, 2);
  return `${head}***@${domain}`;
}

function generateCandidateCode(name: string | null | undefined, email: string): string {
  const cleaned = (name || email.split('@')[0] || 'HOST')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const prefix = cleaned.length >= 3 ? cleaned : 'HOST';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `KUMA-${prefix}${suffix}`;
}

export default async function ReferralPage() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session?.user) {
    redirect('/login?next=/ajak-teman');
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

  const envUrl = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  const hostHeader = reqHeaders.get('x-forwarded-host') || reqHeaders.get('host') || '';
  const protoHeader = reqHeaders.get('x-forwarded-proto') || (hostHeader.startsWith('localhost') ? 'http' : 'https');
  const defaultBaseUrl = envUrl || (hostHeader ? `${protoHeader}://${hostHeader}` : 'https://kuma.id');

  const supabaseAdmin = createSupabaseAdmin();
  let referralCode = '';
  let history: ReferralHistoryItem[] = [];
  let loadError: string | null = null;

  if (!supabaseAdmin) {
    loadError = 'Konfigurasi database server belum lengkap.';
  } else {
    const existingRes = await supabaseAdmin
      .from('referral_codes')
      .select('code')
      .eq('owner_id', user.id)
      .maybeSingle();

    if (existingRes.error) {
      loadError = 'Fitur Ajak Teman belum siap (pastikan migrasi SQL sudah dijalankan).';
    } else if (existingRes.data?.code) {
      referralCode = String(existingRes.data.code);
    } else {
      for (let attempt = 0; attempt < 3; attempt++) {
        const candidate = generateCandidateCode(user.name, user.email);
        const insertRes = await supabaseAdmin
          .from('referral_codes')
          .insert({
            owner_id: user.id,
            owner_email: user.email.toLowerCase(),
            code: candidate,
          })
          .select('code')
          .single();

        if (!insertRes.error && insertRes.data?.code) {
          referralCode = String(insertRes.data.code);
          break;
        }
        if (insertRes.error?.code !== '23505') {
          loadError = 'Gagal menyiapkan kode undangan pribadimu.';
          break;
        }
      }
      if (!referralCode && !loadError) {
        loadError = 'Gagal membuat kode unik. Coba muat ulang halaman.';
      }
    }

    if (!loadError) {
      const redRes = await supabaseAdmin
        .from('referral_redemptions')
        .select('id, referred_email, status, reward_amount, created_at')
        .eq('referrer_owner_id', user.id)
        .order('created_at', { ascending: false });

      if (!redRes.error && Array.isArray(redRes.data)) {
        history = redRes.data.map((row) => {
          const st =
            row.status === 'credited' || row.status === 'cancelled'
              ? row.status
              : 'pending';
          return {
            id: String(row.id),
            maskedEmail: maskEmail(String(row.referred_email || '')),
            status: st,
            rewardAmount: Number(row.reward_amount || 0),
            createdAt: String(row.created_at || ''),
          };
        });
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] transition-colors">
      <AppHeader
        user={{ name: user.name, email: user.email, role: user.role }}
        activeNav="ajak-teman"
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <ReferralClient
          referralCode={referralCode}
          defaultBaseUrl={defaultBaseUrl}
          history={history}
          loadError={loadError}
        />
      </main>

      <AppFooter />
    </div>
  );
}