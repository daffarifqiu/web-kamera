import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { SettingsShell } from '@/components/workspace/SettingsShell';
import { SecuritySettingsClient } from '@/components/workspace/SecuritySettingsClient';

export const dynamic = 'force-dynamic';

export default async function SecuritySettingsPage() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session?.user) {
    redirect('/login?next=/settings/security');
  }

  const user = session.user as {
    name?: string | null;
    email: string;
    role?: string | null;
    emailVerified?: boolean;
    twoFactorEnabled?: boolean | null;
  };

  if (!user.emailVerified) {
    redirect('/login?verify=pending');
  }

  let providerIds: string[] = [];
  try {
    const accounts = await auth.api.listUserAccounts({ headers: reqHeaders });
    if (Array.isArray(accounts)) {
      providerIds = accounts
        .map((acc) => (typeof acc.providerId === 'string' ? acc.providerId : ''))
        .filter(Boolean);
    }
  } catch {
    providerIds = [];
  }

  const hasPasswordAccount =
    providerIds.length === 0 ? true : providerIds.includes('credential');

  return (
    <SettingsShell
      user={{ name: user.name, email: user.email, role: user.role }}
      activeTab="security"
      title="Keamanan & 2FA"
      description="Ubah kata sandi, aktifkan kode verifikasi dua langkah, dan kelola sesi perangkat."
    >
      <SecuritySettingsClient
        hasPasswordAccount={hasPasswordAccount}
        initialTwoFactorEnabled={Boolean(user.twoFactorEnabled)}
      />
    </SettingsShell>
  );
}