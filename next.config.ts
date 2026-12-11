import type { NextConfig } from 'next';

const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY', // Cegah Clickjacking
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff', // Cegah MIME-sniffing XSS
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=()', // Kamera hanya diizinkan untuk domain sendiri
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // Sembunyikan identitas server Next.js
  productionBrowserSourceMaps: false, // Jangan bocorkan source code di production
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;