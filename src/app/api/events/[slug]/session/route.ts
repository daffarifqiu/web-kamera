// Lokasi: src/app/api/events/[slug]/session/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = await req.json();
    const sessionToken = body?.sessionToken;

    if (!slug || !sessionToken || typeof sessionToken !== 'string') {
      return NextResponse.json(
        { ok: false, error: 'INVALID_REQUEST' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.rpc('join_event_session', {
      p_slug: slug,
      p_session_token: sessionToken,
    });

    if (error) {
      console.error('RPC join_event_session error:', error);
      return NextResponse.json(
        { ok: false, error: 'SERVER_ERROR' },
        { status: 500 }
      );
    }

    if (!data?.ok) {
      const code = data?.error || 'DEFAULT';
      const statusMap: Record<string, number> = {
        EVENT_NOT_FOUND: 404,
        EVENT_EXPIRED: 410,
        GUEST_QUOTA_FULL: 403,
      };
      return NextResponse.json(
        { ok: false, error: code },
        { status: statusMap[code] || 400 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error('Session API error:', err);
    return NextResponse.json(
      { ok: false, error: 'SERVER_ERROR' },
      { status: 500 }
    );
  }
}