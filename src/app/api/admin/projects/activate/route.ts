import { NextResponse } from 'next/server';
import { getAuthenticatedStaff, logAdminActivity } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';

const DEFAULT_MILESTONES = [
  {
    title: 'Project Confirmation & Kickoff',
    description: 'Scope locked, timeline approved, and kickoff confirmed with the JUPLEX team.',
    status: 'completed',
    progress_weight: 10,
  },
  {
    title: 'Requirements & Planning',
    description: 'Detailed technical specifications, materials, or architecture blueprint prepared.',
    status: 'in_progress',
    progress_weight: 15,
  },
  {
    title: 'Design & Production',
    description: 'Core engineering, creative design, printing, or software implementation underway.',
    status: 'pending',
    progress_weight: 45,
  },
  {
    title: 'Quality Assurance & Client Review',
    description: 'Thorough testing, inspection, and client walkthrough before final sign-off.',
    status: 'pending',
    progress_weight: 20,
  },
  {
    title: 'Final Delivery & Handover',
    description: 'Completed deliverables handed over with documentation and support guidance.',
    status: 'pending',
    progress_weight: 10,
  },
] as const;

export async function POST(request: Request) {
  try {
    const staff = await getAuthenticatedStaff();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      quoteRequestId?: string;
      customerId?: string;
      title?: string;
      serviceName?: string;
      startDate?: string | null;
      targetCompletionDate?: string | null;
      customerVisibleSummary?: string | null;
      internalNotes?: string | null;
      seedDefaultMilestones?: boolean;
      sendEmail?: boolean;
    };

    const supabase = await createServerSupabaseClient();

    let customerId = body.customerId || null;
    let customerName = '';
    let customerEmail = '';
    let quoteRef: string | undefined;
    let serviceName = body.serviceName?.trim() || '';
    let title = body.title?.trim() || '';

    if (body.quoteRequestId) {
      const { data: existingProject } = await supabase
        .from('client_projects')
        .select('*')
        .eq('quote_request_id', body.quoteRequestId)
        .maybeSingle();

      if (existingProject) {
        return NextResponse.json(
          {
            error: `A project (${existingProject.project_reference}) is already active for this quotation.`,
            project: existingProject,
          },
          { status: 409 }
        );
      }

      const { data: quote, error: qErr } = await supabase
        .from('quote_requests')
        .select('*')
        .eq('id', body.quoteRequestId)
        .single();

      if (qErr || !quote) {
        return NextResponse.json(
          { error: 'Linked quotation not found.' },
          { status: 404 }
        );
      }

      // Ensure customer record exists
      customerId = quote.customer_id;
      if (!customerId) {
        const { data: cust } = await supabase
          .from('customers')
          .upsert(
            {
              email: quote.email.toLowerCase(),
              full_name: quote.full_name,
              phone: quote.phone,
              company_name: quote.company_name,
            },
            { onConflict: 'email' }
          )
          .select('id')
          .single();
        customerId = cust?.id || null;
        if (customerId) {
          await supabase
            .from('quote_requests')
            .update({ customer_id: customerId })
            .eq('id', quote.id);
        }
      }

      customerName = quote.full_name;
      customerEmail = quote.email;
      quoteRef = quote.reference_number;
      serviceName = serviceName || quote.service_name || 'JUPLEX Service';
      title =
        title ||
        `${serviceName} — ${quote.company_name || quote.full_name}`;
    } else if (customerId) {
      const { data: cust, error: cErr } = await supabase
        .from('customers')
        .select('*')
        .eq('id', customerId)
        .single();
      if (cErr || !cust) {
        return NextResponse.json(
          { error: 'Customer not found.' },
          { status: 404 }
        );
      }
      customerName = cust.full_name;
      customerEmail = cust.email;
      serviceName = serviceName || 'Engineering & Digital Service';
      title = title || `${serviceName} — ${cust.full_name}`;
    } else {
      return NextResponse.json(
        { error: 'Either quoteRequestId or customerId is required.' },
        { status: 400 }
      );
    }

    if (!customerId) {
      return NextResponse.json(
        { error: 'Could not resolve customer record.' },
        { status: 400 }
      );
    }

    const { data: project, error: projErr } = await supabase
      .from('client_projects')
      .insert({
        quote_request_id: body.quoteRequestId || null,
        customer_id: customerId,
        title,
        service_name: serviceName,
        status: 'confirmed',
        start_date: body.startDate || new Date().toISOString().slice(0, 10),
        target_completion_date: body.targetCompletionDate || null,
        customer_visible_summary:
          body.customerVisibleSummary?.trim() ||
          'Your project has been confirmed and scheduled by the JUPLEX team.',
        internal_notes: body.internalNotes?.trim() || null,
        created_by: staff.id,
      })
      .select('*')
      .single();

    if (projErr || !project) {
      return NextResponse.json(
        { error: projErr?.message || 'Could not create project.' },
        { status: 500 }
      );
    }

    if (body.seedDefaultMilestones !== false) {
      const rows = DEFAULT_MILESTONES.map((m, idx) => ({
        project_id: project.id,
        title: m.title,
        description: m.description,
        status: m.status,
        progress_weight: m.progress_weight,
        display_order: idx + 1,
        is_customer_visible: true,
        completed_at: m.status === 'completed' ? new Date().toISOString() : null,
      }));
      await supabase.from('project_milestones').insert(rows);
    }

    // Record customer-visible kickoff message
    await supabase.from('customer_messages').insert({
      customer_id: customerId,
      quote_request_id: body.quoteRequestId || null,
      project_id: project.id,
      sender_type: 'admin',
      sender_name: staff.full_name || 'JUPLEX Team',
      sender_id: staff.id,
      body:
        project.customer_visible_summary ||
        `Project ${project.project_reference} is now confirmed and active.`,
      is_internal: false,
    });

    await logAdminActivity({
      actorId: staff.id,
      actorEmail: staff.email,
      action: 'activate_project',
      entityType: 'client_project',
      entityId: project.id,
      summary: `Activated project ${project.project_reference} (${project.title})`,
    });

    let emailResult = null;
    if (body.sendEmail !== false && customerEmail) {
      const siteUrl = getSiteUrl();
      const trackUrl = quoteRef
        ? `${siteUrl}/track-quotation?ref=${encodeURIComponent(quoteRef)}&email=${encodeURIComponent(customerEmail)}`
        : `${siteUrl}/track-quotation`;

      emailResult = await dispatchLifecycleEmail({
        idempotencyKey: `project_confirmed:${project.id}`,
        customerId,
        quoteRequestId: body.quoteRequestId || null,
        projectId: project.id,
        eventType: 'project_confirmed',
        templateKey: 'project_confirmed',
        recipientEmail: customerEmail,
        payload: {
          customerName,
          referenceNumber: quoteRef,
          projectReference: project.project_reference,
          projectTitle: project.title,
          serviceName: project.service_name,
          updateMessage: project.customer_visible_summary,
          actionUrl: trackUrl,
        },
      });
    }

    return NextResponse.json({
      success: true,
      project,
      email: emailResult,
    });
  } catch (err) {
    console.error('[Activate Project Error]', err);
    return NextResponse.json(
      { error: 'Unable to activate project.' },
      { status: 500 }
    );
  }
}
