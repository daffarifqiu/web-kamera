import { redirect } from 'next/navigation';
import { sanitizeEventSlug } from '@/lib/kuma-events';

export default async function EventSlugRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cleanSlug = sanitizeEventSlug(slug);
  if (!cleanSlug) {
    redirect('/dashboard');
  }
  redirect(`/dashboard/${cleanSlug}`);
}