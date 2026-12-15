import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getTrackingSessionHashFromCookies } from '@/lib/tracking-auth';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';
import type { VerifiedCustomerPortalPayload } from '@/types/database';

const decisionSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
  note: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function POST(request: Request) {
  const sessionHash = await getTrackingSessionHashFromCookies();
  if (!sessionHash) {
    return NextResponse.json(
      { error: 'Please verify your email to record a quotation decision.' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid decision payload.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc(
      'record_customer_quote_decision',
      {
        p_session_token_hash: sessionHash,
        p_decision: parsed.data.decision,
        p_note: parsed.data.note || null,
      }
    );

    if (error || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json(
        { error: 'Unable to record decision right now.' },
        { status: 500 }
      );
    }

    const res = data[0] as { ok: boolean; error_code: string | null };
    if (!res.ok) {
      const msg =
        res.error_code === 'quotation_expired'
          ? 'This quotation has passed its validity date and has been marked expired.'
          : res.error_code === 'decision_not_available'
            ? 'Decisions can only be recorded while an official quotation is active.'
            : 'Session expired or unauthorized.';
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { data: updated } = await supabase.rpc(
      'get_verified_customer_portal',
      { p_session_token_hash: sessionHash }
    );

    const portal = updated as VerifiedCustomerPortalPayload | null;
    if (portal?.quote) {
      const tplKey =
        parsed.data.decision === 'accepted'
          ? 'quote_accepted'
          : 'quote_declined';
      await dispatchLifecycleEmail({
        idempotencyKey: `${tplKey}:${portal.quote.reference_number}`,
        customerId: portal.customer?.id || null,
        quoteRequestId: portal.quote.id,
        eventType: tplKey,
        templateKey: tplKey,
        recipientEmail: portal.quote.email,
        payload: {
          customerName: portal.quote.full_name,
          referenceNumber: portal.quote.reference_number,
          serviceName: portal.quote.service_name || 'JUPLEX Service',
          updateMessage: parsed.data.note || null,
          actionUrl: `${getSiteUrl()}/track-quotation`,
        },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, data: updated });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
