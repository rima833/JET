import { Resend } from 'resend';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  renderLifecycleEmail,
  type LifecycleEmailPayload,
  type LifecycleEmailTemplateKey,
} from '@/lib/email-templates';

const DEFAULT_REPLY_TO = 'juplexcreation@gmail.com';

export function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || '';
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'JUPLEX Engineering Technologies <onboarding@resend.dev>';
  const replyTo = process.env.RESEND_REPLY_TO?.trim() || DEFAULT_REPLY_TO;
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET?.trim() || '';

  return {
    configured: Boolean(apiKey),
    webhookConfigured: Boolean(webhookSecret),
    apiKey,
    from,
    replyTo,
    webhookSecret,
  };
}

export interface DispatchEmailInput {
  idempotencyKey?: string;
  customerId?: string | null;
  quoteRequestId?: string | null;
  projectId?: string | null;
  eventType: string;
  templateKey: LifecycleEmailTemplateKey;
  recipientEmail: string;
  payload: LifecycleEmailPayload;
}

export interface DispatchEmailResult {
  notificationId: string | null;
  duplicate: boolean;
  skipped: boolean;
  configured: boolean;
  sent: boolean;
  resendEmailId?: string | null;
  error?: string | null;
}

/**
 * Reliable server-side Resend dispatcher backed by `public.email_notifications` outbox:
 * 1. Enqueues idempotently & checks template toggle + customer non-essential preferences.
 * 2. Sends through Resend with HTML + plain text + idempotency key.
 * 3. Records exact outcome (`sent` vs `failed` with retry schedule) — NEVER claims `delivered` before webhook confirms!
 */
export async function dispatchLifecycleEmail(
  input: DispatchEmailInput
): Promise<DispatchEmailResult> {
  const rendered = renderLifecycleEmail(input.templateKey, input.payload);
  const supabase = await createServerSupabaseClient();

  const { data: queueData, error: queueErr } = await supabase.rpc(
    'enqueue_email_notification',
    {
      p_idempotency_key: input.idempotencyKey || null,
      p_customer_id: input.customerId || null,
      p_quote_request_id: input.quoteRequestId || null,
      p_project_id: input.projectId || null,
      p_event_type: input.eventType,
      p_template_key: input.templateKey,
      p_recipient_email: input.recipientEmail,
      p_subject: rendered.subject,
      p_payload: input.payload,
    }
  );

  if (queueErr || !Array.isArray(queueData) || queueData.length === 0) {
    console.error('[Email Outbox Enqueue Error]', queueErr?.message);
    return {
      notificationId: null,
      duplicate: false,
      skipped: false,
      configured: getResendConfig().configured,
      sent: false,
      error: queueErr?.message || 'Failed to enqueue notification.',
    };
  }

  const row = queueData[0] as {
    notification_id: string;
    duplicate: boolean;
    skipped: boolean;
    skip_reason: string | null;
  };

  if (row.duplicate) {
    return {
      notificationId: row.notification_id,
      duplicate: true,
      skipped: false,
      configured: getResendConfig().configured,
      sent: false,
    };
  }

  if (row.skipped) {
    return {
      notificationId: row.notification_id,
      duplicate: false,
      skipped: true,
      configured: getResendConfig().configured,
      sent: false,
      error: row.skip_reason,
    };
  }

  return deliverQueuedNotification(
    row.notification_id,
    input.recipientEmail,
    rendered.subject,
    rendered.html,
    rendered.text,
    input.idempotencyKey
  );
}

export async function deliverQueuedNotification(
  notificationId: string,
  recipientEmail: string,
  subject: string,
  html: string,
  text: string,
  idempotencyKey?: string | null
): Promise<DispatchEmailResult> {
  const config = getResendConfig();
  const supabase = await createServerSupabaseClient();

  if (!config.configured) {
    const errMsg = 'RESEND_API_KEY is not configured in server environment.';
    await supabase.rpc('record_email_send_outcome', {
      p_notification_id: notificationId,
      p_status: 'failed',
      p_resend_email_id: null,
      p_error: errMsg,
    });
    return {
      notificationId,
      duplicate: false,
      skipped: false,
      configured: false,
      sent: false,
      error: errMsg,
    };
  }

  await supabase.rpc('record_email_send_outcome', {
    p_notification_id: notificationId,
    p_status: 'processing',
    p_resend_email_id: null,
    p_error: null,
  });

  try {
    const resend = new Resend(config.apiKey);
    const sendOptions = idempotencyKey
      ? { idempotencyKey: idempotencyKey.slice(0, 250) }
      : undefined;

    const result = await resend.emails.send(
      {
        from: config.from,
        to: [recipientEmail],
        replyTo: config.replyTo,
        subject,
        html,
        text,
      },
      sendOptions
    );

    if (result.error) {
      const errMsg = result.error.message || 'Resend rejected email send.';
      console.error('[Resend API Error]', errMsg);
      await supabase.rpc('record_email_send_outcome', {
        p_notification_id: notificationId,
        p_status: 'failed',
        p_resend_email_id: null,
        p_error: errMsg,
      });
      return {
        notificationId,
        duplicate: false,
        skipped: false,
        configured: true,
        sent: false,
        error: errMsg,
      };
    }

    const resendId = result.data?.id || null;
    await supabase.rpc('record_email_send_outcome', {
      p_notification_id: notificationId,
      p_status: 'sent',
      p_resend_email_id: resendId,
      p_error: null,
    });

    return {
      notificationId,
      duplicate: false,
      skipped: false,
      configured: true,
      sent: true,
      resendEmailId: resendId,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Resend send exception';
    console.error('[Resend Exception]', errMsg);
    await supabase.rpc('record_email_send_outcome', {
      p_notification_id: notificationId,
      p_status: 'failed',
      p_resend_email_id: null,
      p_error: errMsg,
    });
    return {
      notificationId,
      duplicate: false,
      skipped: false,
      configured: true,
      sent: false,
      error: errMsg,
    };
  }
}

/**
 * Re-render and manually resend/retry an existing email notification from the outbox.
 */
export async function retryEmailNotificationRecord(record: {
  id: string;
  template_key: string;
  recipient_email: string;
  payload: Record<string, unknown>;
}): Promise<DispatchEmailResult> {
  const rendered = renderLifecycleEmail(
    record.template_key as LifecycleEmailTemplateKey,
    record.payload as LifecycleEmailPayload
  );
  return deliverQueuedNotification(
    record.id,
    record.recipient_email,
    rendered.subject,
    rendered.html,
    rendered.text
  );
}
