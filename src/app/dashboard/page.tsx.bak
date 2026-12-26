import React from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@/lib/auth';
import { KumaNavbar } from '@/components/landing/KumaNavbar';

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\/+$/, '');
}

export default async function DashboardIndexPage({ searchParams }: { searchParams?: Promise<{ event?: string; asOwner?: string }> }) {
  const resolvedSearch = (await searchParams) || {};
  const targetSlug = String(resolvedSearch.event || '').trim();
  const isOwnerInspect = resolvedSearch.asOwner === '1' || Boolean(targetSlug);
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect('/login');
  }

  const user = session.user as {
    id: string;
    name?: string;
    email: string;
    role?: string;
    emailVerified?: boolean;
  };

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const isOwner =
    user.role === 'admin' || adminEmails.includes(user.email.toLowerCase());

  if (isOwner && !isOwnerInspect) {
    redirect('/kuma-ops-94x7');
  }

  if (!user.emailVerified) {
    redirect('/login?verify=pending');
  }

  const supabaseAdmin = createClient(
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );

  const { data: events } = await supabaseAdmin
    .from('events')
    .select('id, slug, title, event_date, package_tier, max_guests, created_at')
    .eq(isOwner && targetSlug ? 'slug' : 'owner_id', isOwner && targetSlug ? targetSlug : user.id)
    .order('created_at', { ascending: false });

  if (!events || events.length === 0) {
    redirect('/create');
  }

  if (events.length === 1) {
    redirect(`/dashboard/${events[0].slug}`);
  }

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#1C1B19]">
      <KumaNavbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-28 pb-16 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#B83A2D] font-bold">
              KUMA VAULT · AKUN HOST
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl mt-1">
              Pilih Ruang Acara Kamu
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] mt-1">
              Masuk sebagai <span className="font-semibold text-[#1C1B19]">{user.email}</span>
            </p>
          </div>

          <Link
            href="/create"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] text-xs font-semibold transition shadow-sm"
          >
            + Buat Event Baru
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {events.map((ev) => (
            <Link
              key={ev.id}
              href={`/dashboard/${ev.slug}`}
              className="group rounded-3xl bg-[#EFECE6] border border-[#DFD9CE] hover:border-[#1C1B19] p-5 transition shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-[#1C1B19] text-[#F7F4EF] uppercase">
                    {ev.package_tier || 'trial_5'} · {ev.max_guests || 5} Tamu
                  </span>
                  <span className="font-mono text-[11px] text-[#57534E]">
                    {ev.event_date || ''}
                  </span>
                </div>
                <h2 className="font-serif text-2xl mt-3 group-hover:text-[#B83A2D] transition">
                  {ev.title}
                </h2>
                <p className="font-mono text-xs text-[#57534E] mt-1">
                  kuma.id/e/{ev.slug}
                </p>
              </div>

              <div className="pt-3 border-t border-[#DFD9CE] flex items-center justify-between text-xs font-semibold">
                <span>Buka Kuma Vault</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}