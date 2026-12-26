import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { TwoFactorClient } from '@/components/workspace/TwoFactorClient';

export const dynamic = 'force-dynamic';

function sanitizeNextPath(raw?: string): string {
  if (!raw) return '/dashboard';
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.startsWith('/login')
  ) {
    return '/dashboard';
  }
  return trimmed;
}

export default async function TwoFactorPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string }>;
}) {
  const params = (await searchParams) || {};
  const nextPath = sanitizeNextPath(params.next);

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const sessionUser = session?.user as { emailVerified?: boolean } | undefined;
  if (sessionUser?.emailVerified) {
    redirect(nextPath);
  }

  return <TwoFactorClient nextPath={nextPath} />;
}