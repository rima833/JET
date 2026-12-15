import { NextResponse } from 'next/server';
import { getAuthenticatedStaff, logAdminActivity } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import type { LifecycleEmailTemplateKey } from '@/lib/email-templates';
import { getSiteUrl } from '@/lib/utils';

const ALLOWED_EVENTS: LifecycleEmailTemplateKey[] = [
  'project_started',
  'milestone_completed',
  'project_progress_updated',
  'project_delayed',
  'customer_action_required',
];

export async function POST(request: Request) {
  try {
    const staff = await getAuthenticatedStaff();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      projectId?: string;
      eventType?: LifecycleEmailTemplateKey;
      milestoneTitle?: string;
      updateMessage?: string | null;
    };

    if (!body.projectId || !body.eventType || !ALLOWED_EVENTS.includes(body.eventType)) {
      return NextResponse.json(
        { error: 'Valid projectId and eventType are required.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: project, error: pErr } = await supabase
      .from('client_projects')
      .select('*')
      .eq('id', body.projectId)
      .single();

    if (pErr || !project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const [{ data: customer }, { data: quote }, { data: milestones }] =
      await Promise.all([
        supabase
          .from('customers')
          .select('*')
          .eq('id', project.customer_id)
          .single(),
        project.quote_request_id
          ? supabase
              .from('quote_requests')
              .select('reference_number')
              .eq('id', project.quote_request_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from('project_milestones')
          .select('status, progress_weight, is_customer_visible')
          .eq('project_id', project.id)
          .eq('is_customer_visible', true),
      ]);

    if (!customer) {
      return NextResponse.json(
        { error: 'Linked customer not found.' },
        { status: 404 }
      );
    }

    const visibleList = milestones || [];
    const totalWeight = visibleList.reduce(
      (sum, m) => sum + Number(m.progress_weight || 0),
      0
    );
    const completedWeight = visibleList.reduce(
      (sum, m) =>
        m.status === 'completed' ? sum + Number(m.progress_weight || 0) : sum,
      0
    );
    const progressPercent =
      totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0;

    const siteUrl = getSiteUrl();
    const trackUrl = quote?.reference_number
      ? `${siteUrl}/track-quotation?ref=${encodeURIComponent(
          quote.reference_number
        )}&email=${encodeURIComponent(customer.email)}`
      : `${siteUrl}/track-quotation`;

    const emailResult = await dispatchLifecycleEmail({
      idempotencyKey: `${body.eventType}:${project.id}:${body.milestoneTitle || 'general'}:${Date.now()}`,
      customerId: customer.id,
      quoteRequestId: project.quote_request_id,
      projectId: project.id,
      eventType: body.eventType,
      templateKey: body.eventType,
      recipientEmail: customer.email,
      payload: {
        customerName: customer.full_name,
        referenceNumber: quote?.reference_number,
        projectReference: project.project_reference,
        projectTitle: project.title,
        serviceName: project.service_name,
        milestoneTitle: body.milestoneTitle,
        progressPercent,
        updateMessage: body.updateMessage || project.customer_visible_summary,
        actionUrl: trackUrl,
      },
    });

    await logAdminActivity({
      actorId: staff.id,
      actorEmail: staff.email,
      action: body.eventType,
      entityType: 'client_project',
      entityId: project.id,
      summary: `Sent ${body.eventType} notification for ${project.project_reference} (${progressPercent}%)`,
    });

    return NextResponse.json({
      success: true,
      progressPercent,
      email: emailResult,
    });
  } catch (err) {
    console.error('[Project Milestone Notify Error]', err);
    return NextResponse.json(
      { error: 'Failed to dispatch project update email.' },
      { status: 500 }
    );
  }
}
