import { NextResponse } from 'next/server';
import { getAuthenticatedStaff, logAdminActivity } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import type { LifecycleEmailTemplateKey } from '@/lib/email-templates';
import { getSiteUrl } from '@/lib/utils';

const STATUS_TO_TEMPLATE: Record<string, LifecycleEmailTemplateKey | undefined> =
  {
    under_review: 'quote_under_review',
    awaiting_information: 'quote_info_required',
    quotation_sent: 'quote_ready',
    expired: 'quote_expired',
  };

export async function POST(request: Request) {
  try {
    const staff = await getAuthenticatedStaff();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      quoteRequestId?: string;
      status?: string;
      updateMessage?: string | null;
      sendEmail?: boolean;
      postCustomerMessage?: string | null;
      isInternalMessage?: boolean;
    };

    if (!body.quoteRequestId) {
      return NextResponse.json(
        { error: 'quoteRequestId is required.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: quote, error: qErr } = await supabase
      .from('quote_requests')
      .select('*')
      .eq('id', body.quoteRequestId)
      .single();

    if (qErr || !quote) {
      return NextResponse.json(
        { error: 'Quotation request not found.' },
        { status: 404 }
      );
    }

    // Optional two-way customer message
    if (body.postCustomerMessage && body.postCustomerMessage.trim().length > 0) {
      const { error: msgErr } = await supabase.from('customer_messages').insert({
        customer_id: quote.customer_id,
        quote_request_id: quote.id,
        sender_type: 'admin',
        sender_name: staff.full_name || 'JUPLEX Team',
        sender_id: staff.id,
        body: body.postCustomerMessage.trim(),
        is_internal: Boolean(body.isInternalMessage),
      });
      if (msgErr) {
        return NextResponse.json({ error: msgErr.message }, { status: 500 });
      }
    }

    let emailResult = null;
    const effectiveStatus = body.status || quote.tracking_status || 'submitted';
    const templateKey = STATUS_TO_TEMPLATE[effectiveStatus];

    if (body.sendEmail !== false && templateKey) {
      const siteUrl = getSiteUrl();
      const trackUrl = `${siteUrl}/track-quotation?ref=${encodeURIComponent(
        quote.reference_number
      )}&email=${encodeURIComponent(quote.email)}`;

      const statusStamp = `${quote.id}:${effectiveStatus}:${quote.updated_at || Date.now()}`;
      emailResult = await dispatchLifecycleEmail({
        idempotencyKey: `quote_status:${statusStamp}`,
        customerId: quote.customer_id,
        quoteRequestId: quote.id,
        eventType: templateKey,
        templateKey,
        recipientEmail: quote.email,
        payload: {
          customerName: quote.full_name,
          referenceNumber: quote.reference_number,
          serviceName: quote.service_name || 'JUPLEX Service',
          quotedAmount: quote.quoted_amount,
          validUntil: quote.valid_until,
          updateMessage:
            body.updateMessage ||
            quote.customer_visible_update ||
            body.postCustomerMessage ||
            null,
          actionUrl: trackUrl,
        },
      });
    }

    await logAdminActivity({
      actorId: staff.id,
      actorEmail: staff.email,
      action: 'quote_customer_notify',
      entityType: 'quote_request',
      entityId: quote.id,
      summary: `Notified ${quote.reference_number} (${effectiveStatus})`,
    });

    return NextResponse.json({
      success: true,
      email: emailResult,
    });
  } catch (err) {
    console.error('[Admin Quote Notify Error]', err);
    return NextResponse.json(
      { error: 'Unable to dispatch quotation update.' },
      { status: 500 }
    );
  }
}
