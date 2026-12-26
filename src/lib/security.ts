import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Sanitasi string input user dari tag HTML/script berbahaya (Anti-XSS)
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, '') // Hapus kurung sudut HTML
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim();
}

/**
 * Skema validasi standar untuk pembuatan event & profil host
 */
export const createEventSchema = z.object({
  title: z
    .string()
    .min(2, 'Nama acara minimal 2 karakter')
    .max(80, 'Nama acara maksimal 80 karakter')
    .transform(sanitizeText),
  eventDate: z.string().min(4, 'Tanggal acara wajib diisi'),
  vaultOpenAt: z.string().min(4, 'Waktu buka Galeri Kuma wajib diisi'),
  maxExposures: z.number().int().min(12).max(36).default(24),
  maxGuests: z.number().int().min(1).max(1000).default(5),
});

/**
 * Safe API Error Response (Poin 6: Error detail database/stack trace TIDAK PERNAH bocor ke client)
 */
export function safeErrorResponse(
  error: unknown,
  publicMessage = 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.',
  status = 500
) {
  // Log detail lengkap hanya di server console (bukan ke response browser)
  if (process.env.NODE_ENV !== 'production') {
    console.error('[SERVER_ERROR_DETAIL]:', error);
  } else {
    console.error('[PROD_ERROR]:', error instanceof Error ? error.message : 'Unknown error');
  }

  return NextResponse.json(
    {
      success: false,
      message: publicMessage,
    },
    { status }
  );
}