import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createStatelessSupabaseClient } from '@/lib/supabase/stateless';
import {
  generateSessionToken,
  hashTrackingSecret,
} from '@/lib/tracking-auth';
import { dispatchLifecycleEmail, getResendConfig } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';

const requestCodeSchema = z.object({
  referenceNumber: z
    .string()
    .trim()
    .min(5, 'Enter a valid quotation reference number.')
    .max(40),
  email: z.string().trim().email('Enter a valid email address.').max(180),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = requestCodeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid reference number and email address.' },
        { status: 400 }
      );
    }

    const { referenceNumber, email } = parsed.data;
    const normalizedRef = referenceNumber.toUpperCase();
    const normalizedEmail = email.toLowerCase();
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;

    const supabase = await createServerSupabaseClient();
    const resendCfg = getResendConfig();

    // 1. Issue a secure single-use time-limited access token (30 min, hash-only in DB)
    const rawAccessToken = generateSessionToken();
    const accessTokenHash = hashTrackingSecret(rawAccessToken);

    const { data: linkData, error: linkErr } = await supabase.rpc(
      'create_customer_access_link',
      {
        p_reference_number: normalizedRef,
        p_email: normalizedEmail,
        p_token_hash: accessTokenHash,
        p_ip: ip,
      }
    );

    if (linkErr) {
      return NextResponse.json(
        {
          error:
            'Verification service is temporarily unavailable. Please try again shortly.',
        },
        { status: 500 }
      );
    }

    const linkRow = Array.isArray(linkData)
      ? (linkData[0] as {
          issued: boolean;
          rate_limited: boolean;
          customer_id: string | null;
          quote_request_id: string | null;
          customer_name: string | null;
          service_name: string | null;
        })
      : null;

    if (linkRow?.rate_limited) {
      return NextResponse.json(
        {
          error:
            'Too many verification requests. Please wait 15 minutes before trying again.',
        },
        { status: 429 }
      );
    }

    if (linkRow?.issued) {
      const origin = request.headers.get('origin') || getSiteUrl();
      const accessUrl = `${origin}/track-quotation/access?token=${encodeURIComponent(rawAccessToken)}`;

      if (resendCfg.configured) {
        // Primary: send single-use secure access link via Resend outbox
        await dispatchLifecycleEmail({
          idempotencyKey: `access_link:${accessTokenHash.slice(0, 24)}`,
          customerId: linkRow.customer_id,
          quoteRequestId: linkRow.quote_request_id,
          eventType: 'customer_access_link',
          templateKey: 'customer_access_link',
          recipientEmail: normalizedEmail,
          payload: {
            customerName: linkRow.customer_name || 'Valued Client',
            referenceNumber: normalizedRef,
            serviceName: linkRow.service_name || 'JUPLEX Service',
            actionUrl: accessUrl,
            actionLabel: 'Open Secure Tracking Portal',
          },
        });
      }

      // Always keep Supabase Auth 6-digit OTP operational as well (seamlessly works with or without Resend!)
      const statelessAuth = createStatelessSupabaseClient();
      await statelessAuth.auth
        .signInWithOtp({
          email: normalizedEmail,
          options: {
            shouldCreateUser: true,
            data: {
              full_name: linkRow.customer_name || 'Valued Client',
            },
          },
        })
        .catch(() => {});
    }

    // Generic, non-enumerating production response
    return NextResponse.json({
      sent: true,
      method: resendCfg.configured ? 'link_and_code' : 'code',
      message: resendCfg.configured
        ? 'If a quotation matches those details, a secure single-use access link and verification code have been sent to your email.'
        : 'If a quotation matches those details, a 6-digit verification code has been sent to your email.',
    });
  } catch {
    return NextResponse.json(
      { error: 'Invalid verification request.' },
      { status: 400 }
    );
  }
}
