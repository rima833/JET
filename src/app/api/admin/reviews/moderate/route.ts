import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAuthenticatedStaff, logAdminActivity } from '@/lib/auth';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';

type ModerationAction =
  | 'approve'
  | 'reject'
  | 'clarify'
  | 'feature'
  | 'unfeature'
  | 'unpublish';

export async function POST(request: Request) {
  try {
    const staff = await getAuthenticatedStaff();
    if (!staff) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      reviewId?: string;
      action?: ModerationAction;
      note?: string;
    };

    if (!body.reviewId || !body.action) {
      return NextResponse.json(
        { error: 'reviewId and action are required.' },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: review, error: rErr } = await supabase
      .from('reviews')
      .select('*')
      .eq('id', body.reviewId)
      .single();

    if (rErr || !review) {
      return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    }

    const [{ data: customer }, { data: project }] = await Promise.all([
      supabase
        .from('customers')
        .select('*')
        .eq('id', review.customer_id)
        .single(),
      supabase
        .from('client_projects')
        .select('id, project_reference, title')
        .eq('id', review.project_id)
        .maybeSingle(),
    ]);

    const nowIso = new Date().toISOString();
    const prevHistory = Array.isArray(review.moderation_history)
      ? review.moderation_history
      : [];

    let nextStatus = review.status;
    let nextFeatured = Boolean(review.is_featured);
    let publishedTestimonialId: string | null =
      review.published_testimonial_id || null;
    let emailResult = null;

    if (body.action === 'approve') {
      // Strict consent enforcement: NEVER publish without explicit customer publication consent!
      if (!review.publication_consent) {
        return NextResponse.json(
          {
            error:
              'Cannot publish this review publicly because the customer did not grant publication consent. Keep it as private internal feedback.',
          },
          { status: 400 }
        );
      }

      nextStatus = 'approved';

      // Upsert into public.testimonials using exact customer wording (never rewriting!)
      if (publishedTestimonialId) {
        await supabase
          .from('testimonials')
          .update({
            customer_name: review.display_name,
            company_name: review.company_name,
            testimonial: review.testimonial,
            rating: review.rating,
            image_url: review.avatar_url,
            service_name: review.service_name,
            is_featured: nextFeatured,
            is_published: true,
          })
          .eq('id', publishedTestimonialId);
      } else {
        const { data: createdTest, error: tErr } = await supabase
          .from('testimonials')
          .insert({
            customer_name: review.display_name,
            company_name: review.company_name,
            testimonial: review.testimonial,
            rating: review.rating,
            image_url: review.avatar_url,
            service_name: review.service_name,
            review_id: review.id,
            is_featured: nextFeatured,
            is_published: true,
            display_order: 0,
          })
          .select('id')
          .single();

        if (tErr) {
          return NextResponse.json(
            { error: `Could not publish testimonial: ${tErr.message}` },
            { status: 500 }
          );
        }
        publishedTestimonialId = createdTest.id;
      }

      // Send review_published confirmation email via Resend
      if (customer?.email) {
        const siteUrl = getSiteUrl();
        emailResult = await dispatchLifecycleEmail({
          idempotencyKey: `review_published:${review.id}`,
          customerId: customer.id,
          quoteRequestId: review.quote_request_id,
          projectId: review.project_id,
          eventType: 'review_published',
          templateKey: 'review_published',
          recipientEmail: customer.email,
          payload: {
            customerName: customer.full_name,
            projectReference: project?.project_reference,
            serviceName: review.service_name,
            actionUrl: `${siteUrl}/#testimonials`,
          },
        });
      }
    } else if (body.action === 'reject') {
      nextStatus = 'rejected';
      nextFeatured = false;
      if (publishedTestimonialId) {
        await supabase
          .from('testimonials')
          .update({ is_published: false, is_featured: false })
          .eq('id', publishedTestimonialId);
      }
    } else if (body.action === 'clarify') {
      nextStatus = 'clarification_requested';
      if (customer?.email) {
        const siteUrl = getSiteUrl();
        emailResult = await dispatchLifecycleEmail({
          idempotencyKey: `review_clarification:${review.id}:${Date.now()}`,
          customerId: customer.id,
          quoteRequestId: review.quote_request_id,
          projectId: review.project_id,
          eventType: 'review_clarification',
          templateKey: 'review_clarification',
          recipientEmail: customer.email,
          payload: {
            customerName: customer.full_name,
            projectReference: project?.project_reference,
            serviceName: review.service_name,
            updateMessage:
              body.note?.trim() ||
              'Our quality team would appreciate a brief clarification regarding your submitted review.',
            actionUrl: `${siteUrl}/track-quotation`,
          },
        });
      }
    } else if (body.action === 'feature' || body.action === 'unfeature') {
      nextFeatured = body.action === 'feature';
      if (publishedTestimonialId) {
        await supabase
          .from('testimonials')
          .update({ is_featured: nextFeatured })
          .eq('id', publishedTestimonialId);
      }
    } else if (body.action === 'unpublish') {
      nextStatus = 'pending_review';
      nextFeatured = false;
      if (publishedTestimonialId) {
        await supabase
          .from('testimonials')
          .update({ is_published: false, is_featured: false })
          .eq('id', publishedTestimonialId);
      }
    }

    const updatedHistory = [
      ...prevHistory,
      {
        action: body.action,
        status: nextStatus,
        note: body.note?.trim() || undefined,
        actor: staff.email,
        at: nowIso,
      },
    ];

    const { data: updatedReview, error: updErr } = await supabase
      .from('reviews')
      .update({
        status: nextStatus,
        is_featured: nextFeatured,
        published_testimonial_id: publishedTestimonialId,
        moderation_notes: body.note?.trim() || review.moderation_notes,
        moderated_by: staff.id,
        moderated_at: nowIso,
        moderation_history: updatedHistory,
      })
      .eq('id', review.id)
      .select('*')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    await logAdminActivity({
      actorId: staff.id,
      actorEmail: staff.email,
      action: `review_${body.action}`,
      entityType: 'review',
      entityId: review.id,
      summary: `Review moderation (${body.action}) for ${review.display_name} (${review.service_name})`,
    });

    revalidatePath('/');

    return NextResponse.json({
      success: true,
      review: updatedReview,
      email: emailResult,
    });
  } catch (err) {
    console.error('[Moderate Review Error]', err);
    return NextResponse.json(
      { error: 'Moderation action failed.' },
      { status: 500 }
    );
  }
}
