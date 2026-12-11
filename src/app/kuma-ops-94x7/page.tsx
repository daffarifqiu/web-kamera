import React from 'react';
import { requireAdminOwner } from '@/lib/server-guard';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function FounderCommandCenterPage() {
  const session = await requireAdminOwner();

  return (
    <AdminDashboardClient
      adminUser={{
        name: session.user.name,
        email: session.user.email,
        twoFactorEnabled: Boolean(
          (session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled
        ),
      }}
    />
  );
}