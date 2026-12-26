import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { computeEventWindow } from '@/lib/kuma-pricing';
import { createSupabaseAdmin, getHostEventBySlug } from '@/lib/kuma-events';

type RouteContext = { params: Promise<{ slug: string }> };

const ymdRegex = /^\d{4}-\d{2}-\d{2}$/;

const updateEventSchema = z.object({
  title: z.string().trim().min(3, 'Judul acara minimal 3 karakter.').max(120).optional(),
  eventDate: z
    .string()
    .trim()
    .refine(
      (val) => ymdRegex.test(val) && !Number.isNaN(Date.parse(`${val}T00:00:00Z`)),
      'Format tanggal tidak valid (gunakan YYYY-MM-DD).'
    )
    .optional(),
  albumAccessMode: z.enum(['scheduled', 'force_open', 'force_closed']).optional(),
  guestGalleryMode: z.enum(['all_photos', 'own_only']).optional(),
  allowLikes: z.boolean().optional(),
  revealMode: z.enum(['live', 'scheduled', 'locked']).optional(),
  revealAt: z.string().trim().nullable().optional(),
  frameTheme: z.string().trim().min(1).max(40).optional(),
  lockedPreset: z.string().trim().max(40).nullable().optional(),
  tableCardLabel: z.string().trim().min(1).max(40).optional(),
  tableCardMessage: z.string().trim().min(1).max(180).optional(),
});

async function requireVerifiedUser() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session?.user) {
    return {
      error: NextResponse.json(
        { error: 'Sesi masuk tidak ditemukan. Silakan masuk kembali.' },
        { status: 401 }
      ),
    };
  }

  const user = session.user as {
    id: string;
    email: string;
    emailVerified?: boolean;
  };
  if (!user.emailVerified) {
    return {
      error: NextResponse.json(
        { error: 'Email akun belum diverifikasi.' },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const authCheck = await requireVerifiedUser();
    if ('error' in authCheck) return authCheck.error;

    const { slug } = await context.params;
    const { event, schemaMigrated, error } = await getHostEventBySlug(
      authCheck.user,
      slug
    );

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }
    if (!event) {
      return NextResponse.json(
        { error: 'Acara tidak ditemukan atau bukan milik akun ini.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, event, schemaMigrated });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat memuat pengaturan acara.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const authCheck = await requireVerifiedUser();
    if ('error' in authCheck) return authCheck.error;

    const { slug } = await context.params;
    const { event: existing, schemaMigrated, error } = await getHostEventBySlug(
      authCheck.user,
      slug
    );

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json(
        { error: 'Acara tidak ditemukan atau bukan milik akun ini.' },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = updateEventSchema.safeParse(body);
    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message || 'Data pengaturan acara tidak valid.';
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const data = parsed.data;
    const updatePayload: Record<string, unknown> = {};

    if (data.title !== undefined) updatePayload.title = data.title;

    if (data.eventDate !== undefined) {
      updatePayload.event_date = data.eventDate;
      const computed = computeEventWindow(
        data.eventDate,
        existing.tzOffsetMinutes
      );
      const currentExpiresMs = existing.expiresAt
        ? Date.parse(existing.expiresAt)
        : 0;
      const nextExpiresMs = Math.max(
        Number.isNaN(currentExpiresMs) ? 0 : currentExpiresMs,
        computed.galleryExpiresAt.getTime()
      );
      updatePayload.expires_at = new Date(nextExpiresMs).toISOString();
    }

    if (data.guestGalleryMode !== undefined) {
      updatePayload.guest_gallery_mode = data.guestGalleryMode;
    }

    if (data.revealMode !== undefined) {
      updatePayload.reveal_mode = data.revealMode;
    }

    if (data.revealAt !== undefined) {
      if (data.revealAt === null || data.revealAt === '') {
        updatePayload.reveal_at = null;
      } else {
        const parsedReveal = Date.parse(data.revealAt);
        if (Number.isNaN(parsedReveal)) {
          return NextResponse.json(
            { error: 'Waktu buka galeri tidak valid.' },
            { status: 400 }
          );
        }
        updatePayload.reveal_at = new Date(parsedReveal).toISOString();
      }
    }

    if (data.frameTheme !== undefined) {
      updatePayload.frame_theme = data.frameTheme;
    }

    if (data.lockedPreset !== undefined) {
      updatePayload.locked_preset =
        data.lockedPreset && data.lockedPreset.length > 0
          ? data.lockedPreset
          : null;
    }

    if (data.tableCardLabel !== undefined) {
      updatePayload.table_card_label = data.tableCardLabel;
    }

    if (data.tableCardMessage !== undefined) {
      updatePayload.table_card_message = data.tableCardMessage;
    }

    if (data.albumAccessMode !== undefined) {
      if (!schemaMigrated) {
        return NextResponse.json(
          { error: 'Kolom akses album belum tersedia. Jalankan migrasi SQL terlebih dahulu.' },
          { status: 409 }
        );
      }
      updatePayload.album_access_mode = data.albumAccessMode;
    }

    if (data.allowLikes !== undefined) {
      if (!schemaMigrated) {
        return NextResponse.json(
          { error: 'Kolom suka foto belum tersedia. Jalankan migrasi SQL terlebih dahulu.' },
          { status: 409 }
        );
      }
      updatePayload.allow_likes = data.allowLikes;
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json(
        { error: 'Tidak ada perubahan yang dikirim.' },
        { status: 400 }
      );
    }

    if (schemaMigrated) {
      updatePayload.updated_at = new Date().toISOString();
    }

    const supabaseAdmin = createSupabaseAdmin();
    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Konfigurasi database server belum lengkap.' },
        { status: 500 }
      );
    }

    const { error: updateError } = await supabaseAdmin
      .from('events')
      .update(updatePayload)
      .eq('id', existing.id);

    if (updateError) {
      return NextResponse.json(
        {
          error:
            process.env.NODE_ENV === 'production'
              ? 'Gagal menyimpan perubahan acara.'
              : `Gagal menyimpan perubahan: ${updateError.message}`,
        },
        { status: 500 }
      );
    }

    const refreshed = await getHostEventBySlug(authCheck.user, existing.slug);
    return NextResponse.json({
      ok: true,
      event: refreshed.event ?? existing,
      schemaMigrated: refreshed.schemaMigrated,
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan saat menyimpan pengaturan acara.' },
      { status: 500 }
    );
  }
}