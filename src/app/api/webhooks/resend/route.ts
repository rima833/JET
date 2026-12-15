import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { verifyResendWebhookSignature } from '@/lib/resend-webhook';

export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: 'Webhook verification secret is not configured.' },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const svixId = request.headers.get('svix-id');
  const svixTimestamp = request.headers.get('svix-timestamp');
  const svixSignature = request.headers.get('svix-signature');

  const valid = verifyResendWebhookSignature({
    rawBody,
    svixId,
    svixTimestamp,
    svixSignature,
    secret,
  });

  if (!valid) {
    return NextResponse.json(
      { error: 'Invalid webhook signature.' },
      { status: 401 }
    );
  }

  try {
    const event = JSON.parse(rawBody) as {
      type?: string;
      data?: {
        email_id?: string;
        bounce?: { message?: string };
        reason?: string;
      };
    };

    const eventType = event.type || '';
    const resendEmailId = event.data?.email_id || '';
    const errText = event.data?.bounce?.message || event.data?.reason || null;

    if (eventType && resendEmailId) {
      const supabase = await createServerSupabaseClient();
      await supabase.rpc('apply_resend_webhook_status', {
        p_resend_email_id: resendEmailId,
        p_event_type: eventType,
        p_error: errText,
      });
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Malformed webhook JSON.' }, { status: 400 });
  }
}
