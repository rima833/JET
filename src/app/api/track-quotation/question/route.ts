import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getTrackingSessionHashFromCookies } from '@/lib/tracking-auth';

const questionSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, 'Please enter a message of at least 2 characters.')
    .max(4000, 'Message is too long.'),
});

export async function POST(request: Request) {
  const sessionHash = await getTrackingSessionHashFromCookies();
  if (!sessionHash) {
    return NextResponse.json(
      { error: 'Verification required.' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = questionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid message.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc(
      'post_verified_customer_message',
      {
        p_session_token_hash: sessionHash,
        p_body: parsed.data.message,
      }
    );

    if (error || !Array.isArray(data) || data.length === 0 || !data[0]?.ok) {
      return NextResponse.json(
        {
          error:
            'Unable to send message. Your tracking session may have expired.',
        },
        { status: 401 }
      );
    }

    const { data: updated } = await supabase.rpc(
      'get_verified_customer_portal',
      { p_session_token_hash: sessionHash }
    );

    return NextResponse.json({ ok: true, data: updated });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
