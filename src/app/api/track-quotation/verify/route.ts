import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createStatelessSupabaseClient,
  createVerifiedUserSupabaseClient,
} from '@/lib/supabase/stateless';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  generateSessionToken,
  hashTrackingSecret,
  QUOTE_TRACKING_COOKIE,
} from '@/lib/tracking-auth';

const otpVerifySchema = z.object({
  referenceNumber: z.string().trim().min(5).max(40),
  email: z.string().trim().email().max(180),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = otpVerifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            'Enter the 6-digit verification code sent to your email along with your reference number.',
        },
        { status: 400 }
      );
    }

    const referenceNumber = parsed.data.referenceNumber.toUpperCase();
    const email = parsed.data.email.toLowerCase();
    const code = parsed.data.code;

    const stateless = createStatelessSupabaseClient();

    // Verify 6-digit OTP directly with Supabase Auth ('email' covers returning users; fallback 'signup' covers first-time emails)
    let verifyResult = await stateless.auth.verifyOtp({
      email,
      token: code,
      type: 'email',
    });

    if (verifyResult.error || !verifyResult.data.session?.access_token) {
      verifyResult = await stateless.auth.verifyOtp({
        email,
        token: code,
        type: 'signup',
      });
    }

    if (verifyResult.error || !verifyResult.data.session?.access_token) {
      return NextResponse.json(
        {
          error:
            'Invalid or expired 6-digit code. Please check your email or request a new code.',
        },
        { status: 401 }
      );
    }

    // Exchange cryptographically verified Supabase Auth JWT for a scoped 2-hour quotation tracking session.
    // PostgreSQL reads auth.uid() and auth.users.email directly (client cannot spoof email).
    const sessionToken = generateSessionToken();
    const sessionTokenHash = hashTrackingSecret(sessionToken);

    const verifiedClient = createVerifiedUserSupabaseClient(
      verifyResult.data.session.access_token
    );
    const { data: authRpc, error: authRpcError } = await verifiedClient.rpc(
      'verify_quote_via_supabase_auth',
      {
        p_session_token_hash: sessionTokenHash,
        p_reference_number: referenceNumber,
      }
    );

    if (authRpcError || !Array.isArray(authRpc) || authRpc.length === 0) {
      return NextResponse.json(
        {
          error:
            'Verification could not be completed. Please request a fresh 6-digit code.',
        },
        { status: 401 }
      );
    }

    const row = authRpc[0] as {
      verified: boolean;
      error_code: string | null;
      reference_number: string | null;
    };

    if (!row.verified) {
      const msg =
        row.error_code === 'quote_not_found'
          ? 'No quotation matches that reference number for this email address.'
          : 'Unable to verify email ownership. Please request a new 6-digit code.';
      return NextResponse.json({ error: msg }, { status: 401 });
    }

    const serverSupabase = await createServerSupabaseClient();
    const { data: details } = await serverSupabase.rpc(
      'get_verified_customer_portal',
      { p_session_token_hash: sessionTokenHash }
    );

    const response = NextResponse.json({ verified: true, data: details });
    response.cookies.set(QUOTE_TRACKING_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 2, // 2 hours
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Invalid verification request.' },
      { status: 400 }
    );
  }
}
