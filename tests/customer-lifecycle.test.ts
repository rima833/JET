import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyResendWebhookSignature } from '@/lib/resend-webhook';
import {
  renderLifecycleEmail,
  type LifecycleEmailTemplateKey,
} from '@/lib/email-templates';
import { hashTrackingSecret } from '@/lib/tracking-auth';

describe('Resend Svix webhook signature verification', () => {
  const rawSecretBytes = Buffer.from('juplex-test-webhook-secret-key-32b');
  const secret = `whsec_${rawSecretBytes.toString('base64')}`;

  function sign(id: string, ts: string, body: string) {
    const sig = createHmac('sha256', rawSecretBytes)
      .update(`${id}.${ts}.${body}`)
      .digest('base64');
    return `v1,${sig}`;
  }

  it('accepts a valid freshly signed webhook payload', () => {
    const body = JSON.stringify({
      type: 'email.delivered',
      data: { email_id: 're_test_123' },
    });
    const svixId = 'msg_01JUPLEXTEST';
    const svixTimestamp = String(Math.floor(Date.now() / 1000));
    const svixSignature = sign(svixId, svixTimestamp, body);

    expect(
      verifyResendWebhookSignature({
        rawBody: body,
        svixId,
        svixTimestamp,
        svixSignature,
        secret,
      })
    ).toBe(true);
  });

  it('rejects tampered payloads or invalid signatures', () => {
    const body = '{"type":"email.delivered"}';
    const svixId = 'msg_02';
    const svixTimestamp = String(Math.floor(Date.now() / 1000));
    const svixSignature = sign(svixId, svixTimestamp, body);

    expect(
      verifyResendWebhookSignature({
        rawBody: '{"type":"email.bounced"}',
        svixId,
        svixTimestamp,
        svixSignature,
        secret,
      })
    ).toBe(false);
  });

  it('rejects replayed timestamps older than 5 minutes', () => {
    const body = '{"type":"email.delivered"}';
    const svixId = 'msg_old';
    const staleTs = String(Math.floor(Date.now() / 1000) - 600);
    const svixSignature = sign(svixId, staleTs, body);

    expect(
      verifyResendWebhookSignature({
        rawBody: body,
        svixId,
        svixTimestamp: staleTs,
        svixSignature,
        secret,
      })
    ).toBe(false);
  });

  it('rejects missing headers or empty secrets', () => {
    expect(
      verifyResendWebhookSignature({
        rawBody: '{}',
        svixId: null,
        svixTimestamp: null,
        svixSignature: null,
        secret,
      })
    ).toBe(false);
  });
});

describe('JUPLEX Lifecycle Email Templates', () => {
  const allKeys: LifecycleEmailTemplateKey[] = [
    'quote_received',
    'quote_under_review',
    'quote_info_required',
    'quote_ready',
    'quote_accepted',
    'quote_declined',
    'quote_expired',
    'project_confirmed',
    'project_started',
    'milestone_completed',
    'project_progress_updated',
    'project_delayed',
    'customer_action_required',
    'project_completed',
    'review_invitation',
    'review_received',
    'review_published',
    'review_clarification',
    'customer_access_link',
  ];

  it('renders branded HTML and plain-text output for every lifecycle template without undefined leaks', () => {
    for (const key of allKeys) {
      const rendered = renderLifecycleEmail(key, {
        customerName: 'Amina Bello',
        referenceNumber: 'JX-QT-2026-99999',
        projectReference: 'JX-PRJ-2026-54321',
        serviceName: 'Website Development',
        projectTitle: 'Corporate Portal Revamp',
        milestoneTitle: 'Design & Production',
        progressPercent: 70,
        quotedAmount: 450000,
        validUntil: '2026-12-31',
        updateMessage: 'Milestone completed cleanly.',
        actionUrl: 'https://juplex.example/track-quotation',
      });

      expect(rendered.subject.length).toBeGreaterThan(5);
      expect(rendered.html).toContain('JUPLEX');
      expect(rendered.html).not.toContain('undefined');
      expect(rendered.text.length).toBeGreaterThan(20);
      expect(rendered.text).not.toContain('undefined');
    }
  });

  it('escapes HTML injection payloads inside customer names and messages', () => {
    const rendered = renderLifecycleEmail('quote_received', {
      customerName: '<script>alert(1)</script>',
      referenceNumber: 'JX-QT-2026-00001',
      serviceName: 'DTF Printing',
      updateMessage: '<img src=x onerror=alert(1)>',
    });

    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).not.toContain('<img src=x');
    expect(rendered.html).toContain('&lt;script&gt;');
  });
});

describe('Tracking token hashing', () => {
  it('deterministically hashes tokens into 64-char hex without storing raw secrets', () => {
    const raw = 'sample-one-time-token-xyz-123456';
    const h1 = hashTrackingSecret(raw);
    const h2 = hashTrackingSecret(raw);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toContain(raw);
  });
});
