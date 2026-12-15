import { formatNGN, getSiteUrl } from '@/lib/utils';

export type LifecycleEmailTemplateKey =
  | 'quote_received'
  | 'quote_under_review'
  | 'quote_info_required'
  | 'quote_ready'
  | 'quote_accepted'
  | 'quote_declined'
  | 'quote_expired'
  | 'project_confirmed'
  | 'project_started'
  | 'milestone_completed'
  | 'project_progress_updated'
  | 'project_delayed'
  | 'customer_action_required'
  | 'project_completed'
  | 'review_invitation'
  | 'review_received'
  | 'review_published'
  | 'review_clarification'
  | 'customer_access_link';

export interface LifecycleEmailPayload {
  customerName?: string;
  referenceNumber?: string;
  projectReference?: string;
  serviceName?: string;
  projectTitle?: string;
  milestoneTitle?: string;
  progressPercent?: number;
  quotedAmount?: number | null;
  validUntil?: string | null;
  updateMessage?: string | null;
  actionUrl?: string;
  actionLabel?: string;
  dateLabel?: string;
  unsubscribeUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function firstName(fullName?: string): string {
  const clean = (fullName || '').trim();
  if (!clean) return 'Valued Client';
  return clean.split(/\s+/)[0];
}

function wrapJuplexLayout(opts: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaUrl?: string;
  ctaLabel?: string;
  footerNote?: string;
  unsubscribeUrl?: string;
}): string {
  const siteUrl = getSiteUrl();
  const logoSrc = `${siteUrl}/brand/juplex-mark.webp`;

  const ctaBlock =
    opts.ctaUrl && opts.ctaLabel
      ? `
      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0 8px;">
        <tr>
          <td style="border-radius:10px;background:linear-gradient(135deg,#1d4ed8 0%,#1e40af 100%);">
            <a href="${escapeHtml(opts.ctaUrl)}" target="_blank" rel="noopener noreferrer"
              style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
              ${escapeHtml(opts.ctaLabel)} &rarr;
            </a>
          </td>
        </tr>
      </table>`
      : '';

  const unsubBlock = opts.unsubscribeUrl
    ? `<p style="margin:10px 0 0;font-size:11px;color:#94a3b8;">
        Prefer fewer updates? <a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:#64748b;text-decoration:underline;">Unsubscribe from optional emails</a>
      </p>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(opts.heading)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(10,22,40,0.06);">
      <tr>
        <td style="background:linear-gradient(135deg,#060d1b 0%,#0a1628 55%,#1d4ed8 100%);padding:26px 30px;border-bottom:3px solid #f59e0b;">
          <table role="presentation" cellspacing="0" cellpadding="0" width="100%">
            <tr>
              <td width="52" style="vertical-align:middle;">
                <img src="${logoSrc}" alt="JUPLEX" width="44" height="44" style="display:block;border-radius:10px;border:1px solid rgba(251,191,36,0.45);" />
              </td>
              <td style="padding-left:14px;vertical-align:middle;">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#fbbf24;font-weight:700;">
                  ${escapeHtml(opts.eyebrow)}
                </div>
                <h1 style="margin:4px 0 0;font-size:20px;line-height:1.25;color:#ffffff;font-weight:800;">
                  ${escapeHtml(opts.heading)}
                </h1>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 30px;font-size:14px;line-height:1.65;color:#334155;">
          ${opts.bodyHtml}
          ${ctaBlock}
          ${opts.footerNote ? `<p style="margin:18px 0 0;font-size:12px;color:#64748b;">${opts.footerNote}</p>` : ''}
        </td>
      </tr>
      <tr>
        <td style="padding:20px 30px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
          <strong style="color:#0a1628;">JUPLEX Engineering Technologies (JET)</strong> &middot; Innovation Without Boundaries<br/>
          Abuja, Federal Capital Territory, Nigeria<br/>
          Phone: +234 813 119 6746 &middot; WhatsApp: +234 706 056 7594 &middot; Email: juplexcreation@gmail.com
          ${unsubBlock}
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function detailsTableHtml(rows: Array<[string, string]>): string {
  const valid = rows.filter(([, v]) => Boolean(v && v.trim()));
  if (valid.length === 0) return '';
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;">
    ${valid
      .map(
        ([k, v]) => `<tr>
      <td style="padding:5px 0;font-size:12px;color:#64748b;font-weight:600;width:155px;vertical-align:top;">${escapeHtml(k)}</td>
      <td style="padding:5px 0;font-size:13px;color:#0a1628;font-weight:700;vertical-align:top;">${escapeHtml(v)}</td>
    </tr>`
      )
      .join('')}
  </table>`;
}

export function renderLifecycleEmail(
  templateKey: LifecycleEmailTemplateKey,
  payload: LifecycleEmailPayload
): { subject: string; html: string; text: string } {
  const siteUrl = getSiteUrl();
  const name = firstName(payload.customerName);
  const ref = payload.referenceNumber || '';
  const prjRef = payload.projectReference || '';
  const service = payload.serviceName || 'JUPLEX Engineering Service';
  const dateStr =
    payload.dateLabel ||
    new Date().toLocaleDateString('en-NG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  const trackingUrl = payload.actionUrl || `${siteUrl}/track-quotation`;

  const noteBox = payload.updateMessage
    ? `<div style="margin:16px 0;padding:14px 16px;background:#eff6ff;border-left:4px solid #1d4ed8;border-radius:8px;color:#1e3a8a;font-size:13px;white-space:pre-wrap;">${escapeHtml(payload.updateMessage)}</div>`
    : '';

  const build = (
    eyebrow: string,
    subject: string,
    heading: string,
    intro: string,
    rows: Array<[string, string]>,
    ctaUrl = trackingUrl,
    ctaLabel = 'Open Tracking Portal',
    footerNote = ''
  ) => {
    const html = wrapJuplexLayout({
      eyebrow,
      heading,
      bodyHtml: `<p style="margin:0 0 12px;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 12px;">${intro}</p>
        ${detailsTableHtml(rows)}
        ${noteBox}`,
      ctaUrl,
      ctaLabel,
      footerNote,
      unsubscribeUrl: payload.unsubscribeUrl,
    });

    const textLines = [
      `Dear ${name},`,
      '',
      intro.replace(/<[^>]+>/g, ''),
      '',
      ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
      payload.updateMessage ? `\nUpdate:\n${payload.updateMessage}` : '',
      '',
      ctaUrl ? `${ctaLabel}: ${ctaUrl}` : '',
      '',
      'JUPLEX Engineering Technologies (JET) — Abuja, Nigeria',
      'Phone: +234 813 119 6746 | WhatsApp: +234 706 056 7594 | juplexcreation@gmail.com',
    ];

    return {
      subject,
      html,
      text: textLines.filter((l) => l !== null).join('\n'),
    };
  };

  switch (templateKey) {
    case 'customer_access_link':
      return build(
        'SECURE PORTAL VERIFICATION',
        `Your Secure Access Link (${ref}) — JUPLEX Tracking Portal`,
        'Access Your Quotation & Project Portal',
        `You requested secure access to view quotation <strong>${escapeHtml(ref)}</strong>. Click the button below to open your private tracking dashboard.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          ['Link Validity', 'Single-use · Expires in 30 minutes'],
        ],
        trackingUrl,
        payload.actionLabel || 'Open Secure Tracking Portal',
        'For your security, this link can only be used once and expires in 30 minutes. If you did not request this access, you may safely ignore this email.'
      );

    case 'quote_received':
      return build(
        'QUOTATION RECEIVED',
        `Quotation Request Received (${ref}) — JUPLEX Engineering Technologies`,
        'We Received Your Project Brief',
        `Thank you for submitting your quotation request to <strong>JUPLEX Engineering Technologies</strong>. Our specialists in Abuja have logged your brief and will review your specifications promptly.`,
        [
          ['Quotation Ref', ref],
          ['Service Requested', service],
          ['Submitted On', dateStr],
        ],
        trackingUrl,
        'Track Your Quotation',
        'This confirms receipt of your brief and is not an automated price quote. Official NGN pricing is issued after specialist review.'
      );

    case 'quote_under_review':
      return build(
        'QUOTATION STATUS UPDATE',
        `Your Quotation Request (${ref}) Is Under Review`,
        'Your Project Brief Is Under Review',
        `Our engineering and commercial team is actively reviewing your requirements for <strong>${escapeHtml(service)}</strong>.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          ['Current Status', 'Under Review'],
          ['Updated', dateStr],
        ]
      );

    case 'quote_info_required':
      return build(
        'ACTION NEEDED',
        `Additional Information Needed for ${ref} — JUPLEX`,
        'Quick Clarification Needed',
        `To prepare an accurate NGN quotation for <strong>${escapeHtml(service)}</strong>, our team needs a little more detail from you.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          ['Status', 'Awaiting Information'],
        ],
        trackingUrl,
        'Reply in Tracking Portal'
      );

    case 'quote_ready':
      return build(
        'OFFICIAL QUOTATION READY',
        `Official Quotation Ready (${ref}) — JUPLEX Engineering Technologies`,
        'Your Official NGN Quotation Is Ready',
        `Good news! Your official quotation for <strong>${escapeHtml(service)}</strong> has been approved by JUPLEX and is ready for you to review, download as PDF, and accept or decline online.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          [
            'Approved Amount',
            payload.quotedAmount != null
              ? formatNGN(payload.quotedAmount)
              : 'View in Portal',
          ],
          ['Valid Until', payload.validUntil || 'See Quotation PDF'],
        ],
        trackingUrl,
        'Review Official Quotation'
      );

    case 'quote_accepted':
      return build(
        'QUOTATION ACCEPTED',
        `Quotation Accepted (${ref}) — Next Steps with JUPLEX`,
        'Thank You for Accepting Your Quotation',
        `We have recorded your formal acceptance of quotation <strong>${escapeHtml(ref)}</strong>. Our team will now activate your tracked project workspace and share your delivery milestones.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          ['Accepted On', dateStr],
        ],
        trackingUrl,
        'View Quotation & Next Steps'
      );

    case 'quote_declined':
      return build(
        'QUOTATION DECLINED',
        `Quotation Declined (${ref}) — JUPLEX Engineering Technologies`,
        'Your Decision Has Been Recorded',
        `We have recorded that you declined quotation <strong>${escapeHtml(ref)}</strong>. Should your scope, budget, or timeline change in the future, our team in Abuja is always happy to assist.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          ['Recorded On', dateStr],
        ],
        trackingUrl,
        'View Reference Details'
      );

    case 'quote_expired':
      return build(
        'QUOTATION EXPIRED',
        `Quotation Validity Expired (${ref}) — JUPLEX`,
        'Quotation Validity Period Ended',
        `The validity period for quotation <strong>${escapeHtml(ref)}</strong> has ended. Please reply in your tracking portal or reach out on WhatsApp if you would like a refreshed quotation.`,
        [
          ['Quotation Ref', ref],
          ['Service', service],
          ['Date', dateStr],
        ]
      );

    case 'project_confirmed':
      return build(
        'PROJECT CONFIRMED',
        `Project Confirmed (${prjRef}) — JUPLEX Engineering Technologies`,
        'Your Project Workspace Is Live',
        `Your project <strong>${escapeHtml(payload.projectTitle || service)}</strong> has been officially confirmed and activated. You can now track milestones, progress percentages, and direct messages in your portal.`,
        [
          ['Project Ref', prjRef],
          ['Quotation Ref', ref],
          ['Service', service],
          ['Date', dateStr],
        ],
        trackingUrl,
        'Track Project Progress'
      );

    case 'project_started':
      return build(
        'PROJECT IN PROGRESS',
        `Work Has Started on Your Project (${prjRef})`,
        'Project Execution Is Underway',
        `Our specialists have commenced active execution on <strong>${escapeHtml(payload.projectTitle || service)}</strong>.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Status', 'In Progress'],
          ['Progress', `${payload.progressPercent ?? 0}%`],
        ],
        trackingUrl,
        'View Live Milestones'
      );

    case 'milestone_completed':
      return build(
        'MILESTONE COMPLETED',
        `Milestone Completed (${prjRef}): ${payload.milestoneTitle || 'Project Stage'}`,
        'New Project Milestone Completed',
        `A milestone on your project <strong>${escapeHtml(payload.projectTitle || service)}</strong> has been marked complete!`,
        [
          ['Project Ref', prjRef],
          ['Completed Milestone', payload.milestoneTitle || 'Stage Completed'],
          ['Overall Progress', `${payload.progressPercent ?? 0}%`],
          ['Completed On', dateStr],
        ],
        trackingUrl,
        'View Milestone Timeline'
      );

    case 'project_progress_updated':
      return build(
        'PROJECT UPDATE',
        `Project Update for ${prjRef} — JUPLEX Engineering Technologies`,
        'New Update From Your Project Team',
        `Your JUPLEX team posted a new progress update for <strong>${escapeHtml(payload.projectTitle || service)}</strong>.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Overall Progress', `${payload.progressPercent ?? 0}%`],
          ['Updated', dateStr],
        ],
        trackingUrl,
        'Open Project Dashboard'
      );

    case 'project_delayed':
      return build(
        'SCHEDULE UPDATE',
        `Schedule Update for Project ${prjRef} — JUPLEX`,
        'Important Project Timeline Update',
        `We want to keep you transparently informed regarding an updated schedule on project <strong>${escapeHtml(payload.projectTitle || service)}</strong>.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Date', dateStr],
        ],
        trackingUrl,
        'View Updated Timeline'
      );

    case 'customer_action_required':
      return build(
        'CUSTOMER ACTION REQUIRED',
        `Action Required on Project ${prjRef} — JUPLEX`,
        'Your Input Is Needed to Proceed',
        `Your JUPLEX project team requires your review, confirmation, or materials on <strong>${escapeHtml(payload.projectTitle || service)}</strong> to keep delivery moving smoothly.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Date', dateStr],
        ],
        trackingUrl,
        'Respond in Portal'
      );

    case 'project_completed':
      return build(
        'PROJECT COMPLETED',
        `Project Completed (${prjRef}) — Thank You from JUPLEX`,
        'Your Project Is Complete!',
        `Congratulations — your project <strong>${escapeHtml(payload.projectTitle || service)}</strong> has been formally completed and delivered by JUPLEX Engineering Technologies.`,
        [
          ['Project Ref', prjRef],
          ['Quotation Ref', ref],
          ['Service', service],
          ['Completed On', dateStr],
        ],
        trackingUrl,
        'View Completed Project'
      );

    case 'review_invitation':
      return build(
        'SHARE YOUR EXPERIENCE',
        `How Did We Do? Rate Your Experience on ${prjRef}`,
        'We Value Your Honest Feedback',
        `Now that <strong>${escapeHtml(payload.projectTitle || service)}</strong> is complete, we would love to hear about your experience with JUPLEX Engineering Technologies. It takes less than a minute.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Completed On', dateStr],
        ],
        payload.actionUrl || `${siteUrl}/submit-review`,
        payload.actionLabel || 'Rate & Review JUPLEX',
        'This single-use review invitation link is unique to your completed project. Testimonials are only displayed publicly with your explicit consent and after moderation.'
      );

    case 'review_received':
      return build(
        'REVIEW RECEIVED',
        'Thank You for Reviewing JUPLEX Engineering Technologies',
        'Thank You for Your Feedback!',
        `We sincerely appreciate you taking the time to review your experience on <strong>${escapeHtml(service)}</strong>. Our team will review your feedback shortly.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Submitted On', dateStr],
        ],
        trackingUrl,
        'Return to JUPLEX'
      );

    case 'review_published':
      return build(
        'TESTIMONIAL PUBLISHED',
        'Your Testimonial Is Now Live — JUPLEX Engineering Technologies',
        'Your Verified Testimonial Is Live!',
        `Thank you again for sharing your experience with <strong>JUPLEX Engineering Technologies</strong>. Your approved testimonial is now featured on our website.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Published On', dateStr],
        ],
        siteUrl,
        'Visit JUPLEX Website'
      );

    case 'review_clarification':
      return build(
        'REVIEW FOLLOW-UP',
        'Quick Question Regarding Your JUPLEX Review',
        'Follow-Up on Your Submitted Review',
        `Thank you for sharing feedback on <strong>${escapeHtml(service)}</strong>. Our moderation team sent a brief note regarding your review before publication.`,
        [
          ['Project Ref', prjRef],
          ['Service', service],
          ['Date', dateStr],
        ],
        trackingUrl,
        'Open Portal Messages'
      );
  }
}
