import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getTrackingSessionHashFromCookies } from '@/lib/tracking-auth';

const prefsSchema = z.object({
  milestone_notifications: z.boolean(),
  project_updates: z.boolean(),
  review_reminders: z.boolean(),
  marketing_emails: z.boolean(),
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
    const parsed = prefsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid preference settings.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: ok, error } = await supabase.rpc(
      'update_verified_customer_preferences',
      {
        p_session_token_hash: sessionHash,
        p_milestone_notifications: parsed.data.milestone_notifications,
        p_project_updates: parsed.data.project_updates,
        p_review_reminders: parsed.data.review_reminders,
        p_marketing_emails: parsed.data.marketing_emails,
      }
    );

    if (error || !ok) {
      return NextResponse.json(
        { error: 'Unable to save notification preferences.' },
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
