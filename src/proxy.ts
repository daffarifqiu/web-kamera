import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/events',
  '/orders',
  '/ajak-teman',
  '/settings',
];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Blokir tebakan rute /admin standar agar mengembalikan 404 Not Found
  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/wp-admin'
  ) {
    return NextResponse.rewrite(new URL('/not-found', request.url));
  }

  const hasSessionCookie =
    request.cookies.has('better-auth.session_token') ||
    request.cookies.has('__Secure-better-auth.session_token');

  // 2. Proteksi awal pada Secret Admin Path (wajib memiliki session cookie aktif)
  const secretAdminPath = process.env.ADMIN_SECRET_PATH || '/kuma-ops-94x7';
  if (pathname === secretAdminPath || pathname.startsWith(`${secretAdminPath}/`)) {
    if (!hasSessionCookie) {
      return NextResponse.rewrite(new URL('/not-found', request.url));
    }
  }

  // 3. Proteksi server-side untuk seluruh rute workspace host
  const isProtectedRoute = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isProtectedRoute && !hasSessionCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next();
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/admin',
    '/wp-admin',
    '/kuma-ops-94x7/:path*',
    '/kuma-ops-94x7',
    '/create/:path*',
    '/create',
    '/dashboard/:path*',
    '/dashboard',
    '/events/:path*',
    '/events',
    '/orders/:path*',
    '/orders',
    '/ajak-teman/:path*',
    '/ajak-teman',
    '/settings/:path*',
    '/settings',
  ],
};