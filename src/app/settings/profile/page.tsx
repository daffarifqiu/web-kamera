import React from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { SettingsShell } from '@/components/workspace/SettingsShell';
import { ProfileSettingsClient } from '@/components/workspace/ProfileSettingsClient';

export const dynamic = 'force-dynamic';

export default async function ProfileSettingsPage() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session?.user) {
    redirect('/login?next=/settings/profile');
  }

  const user = session.user as {
    name?: string | null;
    email: string;
    role?: string | null;
    emailVerified?: boolean;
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

  const hasGoogleLinked = providerIds.includes('google');
  const hasPasswordAccount =
    providerIds.length === 0 ? true : providerIds.includes('credential');

  return (
    <SettingsShell
      user={{ name: user.name, email: user.email, role: user.role }}
      activeTab="profile"
      title="Profil Akun"
      description="Atur nama tampilan dan lihat metode masuk yang terhubung ke akunmu."
    >
      <ProfileSettingsClient
        initialName={user.name || ''}
        email={user.email}
        emailVerified={Boolean(user.emailVerified)}
        hasPasswordAccount={hasPasswordAccount}
        hasGoogleLinked={hasGoogleLinked}
      />
    </SettingsShell>
  );
}