import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  getTrackingSessionHashFromCookies,
  hashTrackingSecret,
} from '@/lib/tracking-auth';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';

const submitReviewSchema = z.object({
  token: z.string().trim().optional(),
  rating: z.number().int().min(1).max(5),
  testimonial: z.string().trim().min(10, 'Please write at least 10 characters.').max(2500),
  additional_feedback: z.string().trim().max(2000).optional().nullable(),
  display_name: z.string().trim().max(120).optional().nullable(),
  company_name: z.string().trim().max(140).optional().nullable(),
  avatar_url: z.string().trim().max(600).optional().nullable(),
  publication_consent: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = submitReviewSchema.safeParse(body);

    if (!parsed.success) {
      const firstErr =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ||
        'Please complete your rating and written testimonial.';
      return NextResponse.json({ error: firstErr }, { status: 400 });
    }

    const data = parsed.data;
    const tokenHash =
      data.token && data.token.length >= 16
        ? hashTrackingSecret(data.token)
        : null;
    const sessionHash = !tokenHash
      ? await getTrackingSessionHashFromCookies()
      : null;

    if (!tokenHash && !sessionHash) {
      return NextResponse.json(
        { error: 'A valid review invitation link or verified session is required.' },
        { status: 401 }
      );
    }

    // Only accept avatar URLs from our own storage domain if provided
    const safeAvatarUrl =
      data.avatar_url &&
      data.avatar_url.includes('/storage/v1/object/public/review-avatars/')
        ? data.avatar_url
        : null;

    const supabase = await createServerSupabaseClient();
    const { data: rpcRows, error: rpcErr } = await supabase.rpc(
      'submit_customer_review',
      {
        p_token_hash: tokenHash,
        p_session_token_hash: sessionHash,
        p_rating: data.rating,
        p_testimonial: data.testimonial,
        p_additional_feedback: data.additional_feedback || null,
        p_display_name: data.display_name || null,
        p_company_name: data.company_name || null,
        p_avatar_url: safeAvatarUrl,
        p_publication_consent: data.publication_consent,
      }
    );

    if (rpcErr || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      return NextResponse.json(
        { error: 'Unable to submit review at this time.' },
        { status: 500 }
      );
    }

    const row = rpcRows[0] as {
      ok: boolean;
      error_code: string | null;
      review_id: string | null;
      customer_id: string | null;
      project_id: string | null;
      quote_request_id: string | null;
      recipient_email: string | null;
      customer_name: string | null;
      project_reference: string | null;
      service_name: string | null;
    };

    if (!row.ok) {
      const errorMap: Record<string, { msg: string; status: number }> = {
        invalid_token: {
          msg: 'This review invitation link is invalid.',
          status: 401,
        },
        revoked: {
          msg: 'This review link has been replaced by a newer invitation.',
          status: 401,
        },
        already_used: {
          msg: 'This review invitation link has already been used.',
          status: 409,
        },
        expired: {
          msg: 'This review invitation link has expired. Contact JUPLEX for a fresh link.',
          status: 410,
        },
        already_submitted: {
          msg: 'A review has already been submitted for this project.',
          status: 409,
        },
        unauthenticated: {
          msg: 'Please open your review link or verify your quotation session first.',
          status: 401,
        },
        project_not_completed: {
          msg: 'Reviews are enabled once a project has been marked completed.',
          status: 403,
        },
      };
      const mapped = errorMap[row.error_code || ''] || {
        msg: 'Unable to submit review.',
        status: 400,
      };
      return NextResponse.json(
        { error: mapped.msg, code: row.error_code },
        { status: mapped.status }
      );
    }

    // Queue thank-you acknowledgement email idempotently
    if (row.recipient_email && row.review_id) {
      const siteUrl = getSiteUrl();
      await dispatchLifecycleEmail({
        idempotencyKey: `review_received:${row.review_id}`,
        customerId: row.customer_id,
        quoteRequestId: row.quote_request_id,
        projectId: row.project_id,
        eventType: 'review_received',
        templateKey: 'review_received',
        recipientEmail: row.recipient_email,
        payload: {
          customerName: row.customer_name || data.display_name || undefined,
          projectReference: row.project_reference || undefined,
          serviceName: row.service_name || undefined,
          actionUrl: `${siteUrl}/track-quotation`,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        reviewId: row.review_id,
        status: data.publication_consent ? 'pending_review' : 'private_feedback',
        message: data.publication_consent
          ? 'Thank you! Your review has been received and queued for moderation before publication.'
          : 'Thank you! Your private feedback has been recorded for our internal quality team.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[Submit Review Error]', err);
    return NextResponse.json(
      { error: 'Unable to process review submission.' },
      { status: 500 }
    );
  }
}
