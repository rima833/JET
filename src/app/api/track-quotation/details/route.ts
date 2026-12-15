import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  getTrackingSessionHashFromCookies,
  QUOTE_TRACKING_COOKIE,
} from '@/lib/tracking-auth';

export async function GET() {
  const sessionHash = await getTrackingSessionHashFromCookies();
  if (!sessionHash) {
    return NextResponse.json({ error: 'Not verified' }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('get_verified_customer_portal', {
    p_session_token_hash: sessionHash,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: 'Verification session expired. Please verify again.' },
      { status: 401 }
    );
  }

  return NextResponse.json({ verified: true, data });
}

export async function DELETE() {
  const response = NextResponse.json({ signedOut: true });
  response.cookies.delete(QUOTE_TRACKING_COOKIE);
  return response;
}
