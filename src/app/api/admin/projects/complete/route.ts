import { NextResponse } from 'next/server';
import { getAuthenticatedStaff, logAdminActivity } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import { generateSessionToken, hashTrackingSecret } from '@/lib/tracking-auth';
import { getSiteUrl } from '@/lib/utils';

/**
 * Critical Project Completion & Automated Review Invitation Workflow:
 * 1. Marks project completed + records completion date.
 * 2. Marks the final milestone complete.
 * 3. Updates linked quotation status to `completed` and records customer-visible completion update.
 * 4. Queues idempotent `project_completed` email via Resend.
 * 5. Generates a secure, single-use hashed review invitation token (configurable expiry)
 *    without duplicating active invitations unless `forceResendInvite` is explicitly requested.
 * 6. Dispatches `review_invitation` email with `/submit-review?token=...`.
 */
export async function POST(request: Request) {
  try {
    const staff = await getAuthenticatedStaff();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      projectId?: string;
      completionSummary?: string | null;
      expiryDays?: number;
      forceResendInvite?: boolean;
    };

    if (!body.projectId) {
      return NextResponse.json(
        { error: 'projectId is required.' },
        { status: 400 }
      );
    }

    const expiryDays = Math.min(
      Math.max(Number(body.expiryDays || 14), 1),
      90
    );

    const supabase = await createServerSupabaseClient();
    const { data: project, error: projErr } = await supabase
      .from('client_projects')
      .select('*')
      .eq('id', body.projectId)
      .single();

    if (projErr || !project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const { data: customer } = await supabase
      .from('customers')
      .select('*')
      .eq('id', project.customer_id)
      .single();

    if (!customer) {
      return NextResponse.json(
        { error: 'Linked customer record not found.' },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const wasAlreadyCompleted = project.status === 'completed';

    // 1. Mark project COMPLETED & record completion date
    const completionMessage =
      body.completionSummary?.trim() ||
      project.customer_visible_summary ||
      `Project ${project.project_reference} has been completed and delivered.`;

    const { data: updatedProject, error: updErr } = await supabase
      .from('client_projects')
      .update({
        status: 'completed',
        completed_at: project.completed_at || nowIso,
        customer_visible_summary: completionMessage,
      })
      .eq('id', project.id)
      .select('*')
      .single();

    if (updErr || !updatedProject) {
      return NextResponse.json(
        { error: updErr?.message || 'Could not update project.' },
        { status: 500 }
      );
    }

    // 2. Mark the final project milestone complete
    const { data: milestones } = await supabase
      .from('project_milestones')
      .select('*')
      .eq('project_id', project.id)
      .order('display_order', { ascending: false })
      .limit(1);

    if (milestones && milestones.length > 0 && milestones[0].status !== 'completed') {
      await supabase
        .from('project_milestones')
        .update({
          status: 'completed',
          completed_at: nowIso,
          customer_update:
            milestones[0].customer_update ||
            'Final milestone completed upon project handover.',
        })
        .eq('id', milestones[0].id);
    }

    // 3. Update linked quote status + timeline if applicable
    let quoteRef: string | undefined;
    if (project.quote_request_id) {
      const { data: quote } = await supabase
        .from('quote_requests')
        .update({
          tracking_status: 'completed',
          customer_visible_update: completionMessage,
        })
        .eq('id', project.quote_request_id)
        .select('reference_number')
        .single();
      quoteRef = quote?.reference_number;

      if (!wasAlreadyCompleted) {
        await supabase.from('quote_status_history').insert({
          quote_request_id: project.quote_request_id,
          status: 'completed',
          public_message: completionMessage,
          actor_type: 'admin',
          actor_id: staff.id,
        });
      }
    }

    // 4. Post customer-visible completion update message once
    if (!wasAlreadyCompleted) {
      await supabase.from('customer_messages').insert({
        customer_id: customer.id,
        quote_request_id: project.quote_request_id,
        project_id: project.id,
        sender_type: 'system',
        sender_name: 'JUPLEX Project Team',
        sender_id: staff.id,
        body: completionMessage,
        is_internal: false,
      });
    }

    const siteUrl = getSiteUrl();
    const trackUrl = quoteRef
      ? `${siteUrl}/track-quotation?ref=${encodeURIComponent(quoteRef)}&email=${encodeURIComponent(customer.email)}`
      : `${siteUrl}/track-quotation`;

    // 5. Queue idempotent project completion email
    const completionEmail = await dispatchLifecycleEmail({
      idempotencyKey: `project_completed:${project.id}`,
      customerId: customer.id,
      quoteRequestId: project.quote_request_id,
      projectId: project.id,
      eventType: 'project_completed',
      templateKey: 'project_completed',
      recipientEmail: customer.email,
      payload: {
        customerName: customer.full_name,
        referenceNumber: quoteRef,
        projectReference: updatedProject.project_reference,
        projectTitle: updatedProject.title,
        serviceName: updatedProject.service_name,
        updateMessage: completionMessage,
        actionUrl: trackUrl,
      },
    });

    // 6. Generate single-use review invitation token (deduplicated unless forceResendInvite)
    const { data: existingReview } = await supabase
      .from('reviews')
      .select('id, status')
      .eq('project_id', project.id)
      .maybeSingle();

    let reviewEmail = null;
    let reviewInviteSkippedReason: string | null = null;
    let reviewInviteExpiresAt: string | null = null;

    if (existingReview) {
      reviewInviteSkippedReason = 'Customer has already submitted a review for this project.';
    } else {
      const { data: activeTokens } = await supabase
        .from('review_invitation_tokens')
        .select('id, expires_at')
        .eq('project_id', project.id)
        .is('used_at', null)
        .is('revoked_at', null)
        .gt('expires_at', nowIso);

      if (activeTokens && activeTokens.length > 0 && !body.forceResendInvite) {
        reviewInviteSkippedReason =
          'An active review invitation was already issued. Use Resend Review Invitation to generate a fresh link.';
      } else {
        // Revoke any old unconsumed invite tokens before issuing fresh one
        await supabase
          .from('review_invitation_tokens')
          .update({ revoked_at: nowIso })
          .eq('project_id', project.id)
          .is('used_at', null)
          .is('revoked_at', null);

        const rawToken = generateSessionToken();
        const tokenHash = hashTrackingSecret(rawToken);
        const expiresAt = new Date(
          Date.now() + expiryDays * 24 * 60 * 60 * 1000
        ).toISOString();
        reviewInviteExpiresAt = expiresAt;

        const { data: inviteRow, error: invErr } = await supabase
          .from('review_invitation_tokens')
          .insert({
            project_id: project.id,
            quote_request_id: project.quote_request_id,
            customer_id: customer.id,
            email: customer.email,
            token_hash: tokenHash,
            expires_at: expiresAt,
            issued_by: staff.id,
          })
          .select('id')
          .single();

        if (!invErr && inviteRow) {
          const reviewUrl = `${siteUrl}/submit-review?token=${encodeURIComponent(rawToken)}`;
          const inviteIdempotency = body.forceResendInvite
            ? `review_invitation:${project.id}:resend:${inviteRow.id}`
            : `review_invitation:${project.id}:initial`;

          reviewEmail = await dispatchLifecycleEmail({
            idempotencyKey: inviteIdempotency,
            customerId: customer.id,
            quoteRequestId: project.quote_request_id,
            projectId: project.id,
            eventType: 'review_invitation',
            templateKey: 'review_invitation',
            recipientEmail: customer.email,
            payload: {
              customerName: customer.full_name,
              referenceNumber: quoteRef,
              projectReference: updatedProject.project_reference,
              projectTitle: updatedProject.title,
              serviceName: updatedProject.service_name,
              validUntil: expiresAt.slice(0, 10),
              actionUrl: reviewUrl,
            },
          });
        }
      }
    }

    await logAdminActivity({
      actorId: staff.id,
      actorEmail: staff.email,
      action: body.forceResendInvite
        ? 'resend_review_invitation'
        : 'complete_project',
      entityType: 'client_project',
      entityId: project.id,
      summary: body.forceResendInvite
        ? `Resent review invitation for ${updatedProject.project_reference}`
        : `Completed project ${updatedProject.project_reference} and issued review invitation`,
    });

    return NextResponse.json({
      success: true,
      project: updatedProject,
      completionEmail,
      reviewEmail,
      reviewInviteExpiresAt,
      reviewInviteSkippedReason,
    });
  } catch (err) {
    console.error('[Complete Project Error]', err);
    return NextResponse.json(
      { error: 'Unable to complete project workflow.' },
      { status: 500 }
    );
  }
}
