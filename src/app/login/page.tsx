import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { LoginClient } from '@/components/workspace/LoginClient';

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

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string; verify?: string; ref?: string }>;
}) {
  const params = (await searchParams) || {};
  const refCode = (params.ref || '').trim().toUpperCase();
  if (refCode) {
    try {
      const { cookies } = await import('next/headers');
      const cookieStore = await cookies();
      cookieStore.set('kuma_ref', refCode.slice(0, 40), {
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
        sameSite: 'lax',
      });
    } catch {
      // Abaikan jika cookie store tidak tersedia pada konteks tertentu
    }
  }
  const nextPath = sanitizeNextPath(params.next);
  const isVerifyPending = params.verify === 'pending';

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const sessionUser = session?.user as
    | { email?: string; emailVerified?: boolean }
    | undefined;

  if (sessionUser?.emailVerified && !isVerifyPending) {
    redirect(nextPath);
  }

  const hasGoogleOAuth =
    Boolean((process.env.GOOGLE_CLIENT_ID || '').trim()) &&
    Boolean((process.env.GOOGLE_CLIENT_SECRET || '').trim());

  return (
    <LoginClient
      hasGoogleOAuth={hasGoogleOAuth}
      nextPath={nextPath}
      initialVerifyPending={isVerifyPending || Boolean(sessionUser && !sessionUser.emailVerified)}
      prefillEmail={sessionUser?.email || ''}
    />
  );
}