import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  generateSessionToken,
  hashTrackingSecret,
  QUOTE_TRACKING_COOKIE,
} from '@/lib/tracking-auth';

/**
 * Consumes a single-use, time-limited customer access link token on the server,
 * establishes an httpOnly protected session cookie (4 hours), and redirects cleanly
 * to /track-quotation so no raw token ever remains in browser URLs or history.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawToken = url.searchParams.get('token')?.trim() || '';

  if (!rawToken || rawToken.length < 20) {
    return NextResponse.redirect(
      new URL('/track-quotation?access_error=invalid', url.origin)
    );
  }

  const tokenHash = hashTrackingSecret(rawToken);
  const sessionToken = generateSessionToken();
  const sessionTokenHash = hashTrackingSecret(sessionToken);

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('consume_customer_access_token', {
    p_token_hash: tokenHash,
    p_session_token_hash: sessionTokenHash,
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    return NextResponse.redirect(
      new URL('/track-quotation?access_error=invalid', url.origin)
    );
  }

  const row = data[0] as {
    verified: boolean;
    error_code: string | null;
  };

  if (!row.verified) {
    const code = row.error_code || 'expired';
    return NextResponse.redirect(
      new URL(
        `/track-quotation?access_error=${encodeURIComponent(code)}`,
        url.origin
      )
    );
  }

  const response = NextResponse.redirect(new URL('/track-quotation', url.origin));
  response.cookies.set(QUOTE_TRACKING_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 4, // 4 hours
  });
  return response;
}
