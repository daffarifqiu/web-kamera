import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';

/**
 * Mengambil sesi user aktif di Server Component / API Route (Server-side only)
 */
export async function getServerSession() {
  return await auth.api.getSession({
    headers: await headers(),
  });
}

/**
 * Wajib Login (Host / Client)
 */
export async function requireUser() {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }
  return session;
}

/**
 * Wajib Admin Owner + Verifikasi Email Terdaftar di ADMIN_EMAILS
 * (Poin 13: Role admin aman di server, bukan sekadar cek di browser)
 */
export async function requireAdminOwner() {
  const session = await getServerSession();
  const allowedAdmins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase());

  if (
    !session?.user ||
    session.user.role !== 'admin' ||
    !allowedAdmins.includes(session.user.email.toLowerCase())
  ) {
    // Kembalikan 404 / redirect ke beranda agar keberadaan panel admin tetap rahasia
    redirect('/404');
  }

  return session;
}