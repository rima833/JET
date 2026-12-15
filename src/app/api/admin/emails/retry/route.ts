import { NextResponse } from 'next/server';
import { getAuthenticatedStaff, logAdminActivity } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { retryEmailNotificationRecord } from '@/lib/email-service';

export async function POST(request: Request) {
  try {
    const staff = await getAuthenticatedStaff();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      notificationId?: string;
      retryAllFailed?: boolean;
    };

    const supabase = await createServerSupabaseClient();

    if (body.retryAllFailed) {
      const { data: failedRows, error } = await supabase
        .from('email_notifications')
        .select('id, template_key, recipient_email, payload, attempt_count, max_attempts')
        .in('status', ['failed', 'pending'])
        .order('created_at', { ascending: true })
        .limit(25);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const eligible = (failedRows || []).filter(
        (r) => (r.attempt_count || 0) < (r.max_attempts || 5)
      );

      let sentCount = 0;
      let failedCount = 0;
      for (const rec of eligible) {
        const res = await retryEmailNotificationRecord({
          id: rec.id,
          template_key: rec.template_key,
          recipient_email: rec.recipient_email,
          payload: (rec.payload || {}) as Record<string, unknown>,
        });
        if (res.sent) sentCount += 1;
        else failedCount += 1;
      }

      await logAdminActivity({
        actorId: staff.id,
        actorEmail: staff.email,
        action: 'bulk_retry_emails',
        entityType: 'email_notification',
        summary: `Retried ${eligible.length} notifications (${sentCount} sent, ${failedCount} failed)`,
      });

      return NextResponse.json({
        success: true,
        retried: eligible.length,
        sentCount,
        failedCount,
      });
    }

    if (!body.notificationId) {
      return NextResponse.json(
        { error: 'notificationId or retryAllFailed is required.' },
        { status: 400 }
      );
    }

    const { data: rec, error: fetchErr } = await supabase
      .from('email_notifications')
      .select('id, template_key, recipient_email, payload')
      .eq('id', body.notificationId)
      .single();

    if (fetchErr || !rec) {
      return NextResponse.json(
        { error: 'Notification record not found.' },
        { status: 404 }
      );
    }

    const result = await retryEmailNotificationRecord({
      id: rec.id,
      template_key: rec.template_key,
      recipient_email: rec.recipient_email,
      payload: (rec.payload || {}) as Record<string, unknown>,
    });

    await logAdminActivity({
      actorId: staff.id,
      actorEmail: staff.email,
      action: 'retry_email',
      entityType: 'email_notification',
      entityId: rec.id,
      summary: `Manual resend of ${rec.template_key} to ${rec.recipient_email} (${result.sent ? 'sent' : 'failed'})`,
    });

    return NextResponse.json({
      success: result.sent,
      result,
    });
  } catch (err) {
    console.error('[Admin Retry Email Error]', err);
    return NextResponse.json(
      { error: 'Unable to retry email notification.' },
      { status: 500 }
    );
  }
}
