import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { getHostEvents, sanitizeEventSlug } from '@/lib/kuma-events';
import { AppHeader } from '@/components/workspace/AppHeader';
import { AppFooter } from '@/components/workspace/AppFooter';
import { DashboardClient } from '@/components/workspace/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardIndexPage({
  searchParams,
}: {
  searchParams?: Promise<{ event?: string; asOwner?: string }>;
}) {
  const params = (await searchParams) || {};
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session?.user) {
    redirect('/login?next=/dashboard');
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

  if (params.event) {
    const targetSlug = sanitizeEventSlug(params.event);
    if (targetSlug) {
      redirect(`/dashboard/${targetSlug}`);
    }
  }

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const secretAdminPath = process.env.ADMIN_SECRET_PATH || '/kuma-ops-94x7';
  const isOwner =
    user.role === 'admin' || adminEmails.includes(user.email.toLowerCase());

  if (isOwner && params.asOwner !== '1') {
    redirect(secretAdminPath);
  }

  const { events, schemaMigrated, error } = await getHostEvents({
    id: user.id,
    email: user.email,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] dark:bg-[#141311] text-[#141311] dark:text-[#F5F1EA] transition-colors">
      <AppHeader
        user={{ name: user.name, email: user.email, role: user.role }}
        activeNav="acara"
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <DashboardClient
          initialEvents={events}
          schemaMigrated={schemaMigrated}
          loadError={error}
        />
      </main>

      <AppFooter />
    </div>
  );
}