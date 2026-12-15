import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { quoteRequestSchema } from '@/lib/validations';
import { calculatePricingEstimate } from '@/lib/pricing';
import { dispatchLifecycleEmail } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';
import type { QuotationPricingRule } from '@/types/database';

const smartAnswerSchema = z.object({
  question_id: z.string().uuid().optional().nullable(),
  field_key: z.string().trim().min(1).max(160),
  question_label: z.string().trim().min(1).max(240),
  answer_value: z.unknown(),
});

const selectedTemplateEstimateSchema = z.object({
  template_id: z.string().uuid(),
  template_name: z.string().trim().min(1).max(160),
  answers: z.record(z.string(), z.unknown()).optional().default({}),
});

const extendedQuoteSchema = quoteRequestSchema.extend({
  template_id: z.string().uuid().optional().or(z.literal('')),
  selected_templates: z
    .array(selectedTemplateEstimateSchema)
    .max(10)
    .optional()
    .default([]),
  answers: z.array(smartAnswerSchema).max(120).optional().default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = extendedQuoteSchema.safeParse(body);

    if (!parsed.success) {
      const firstError =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ||
        'Please review the required quotation fields.';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const data = parsed.data;

    if (data.website && data.website.length > 0) {
      return NextResponse.json(
        { referenceNumber: 'JX-QT-RECEIVED' },
        { status: 201 }
      );
    }

    const safeAttachmentPath =
      data.attachment_path && data.attachment_path.startsWith('submissions/')
        ? data.attachment_path
        : null;

    const supabase = await createServerSupabaseClient();

    // Server-side authoritative estimate calculation across single or multiple selected services
    let estimatedMin: number | null = null;
    let estimatedMax: number | null = null;
    const combinedBreakdown: Array<{ label: string; amount: number }> = [];

    const templatesToPrice =
      data.selected_templates.length > 0
        ? data.selected_templates
        : data.template_id
          ? [
              {
                template_id: data.template_id,
                template_name: data.service_name,
                answers: Object.fromEntries(
                  data.answers.map((a) => [a.field_key, a.answer_value])
                ),
              },
            ]
          : [];

    if (templatesToPrice.length > 0) {
      const templateIds = Array.from(
        new Set(templatesToPrice.map((t) => t.template_id))
      );
      const { data: ruleRows } = await supabase
        .from('quotation_pricing_rules')
        .select('*')
        .in('template_id', templateIds)
        .eq('is_enabled', true);

      if (ruleRows && ruleRows.length > 0) {
        const ruleByTemplate = new Map<string, QuotationPricingRule>();
        for (const r of ruleRows) {
          ruleByTemplate.set(
            r.template_id as string,
            r as unknown as QuotationPricingRule
          );
        }

        let runningMin = 0;
        let runningMax = 0;
        let pricedCount = 0;
        const isMulti = templatesToPrice.length > 1;

        for (const item of templatesToPrice) {
          const rule = ruleByTemplate.get(item.template_id);
          if (!rule) continue;
          const estimate = calculatePricingEstimate(rule, item.answers);
          if (!estimate) continue;

          pricedCount += 1;
          runningMin += estimate.minEstimate;
          runningMax += estimate.maxEstimate;
          for (const line of estimate.breakdown) {
            combinedBreakdown.push({
              label: isMulti
                ? `[${item.template_name}] ${line.label}`
                : line.label,
              amount: line.amount,
            });
          }
        }

        if (pricedCount > 0) {
          estimatedMin = runningMin;
          estimatedMax = runningMax;
        }
      }
    }

    const primaryTemplateId =
      data.selected_templates[0]?.template_id || data.template_id || null;

    const { data: rpcData, error } = await supabase.rpc(
      'submit_smart_quote_request',
      {
        p_full_name: data.full_name,
        p_company_name: data.company_name || null,
        p_email: data.email,
        p_phone: data.phone,
        p_service_id: data.service_id || null,
        p_template_id: primaryTemplateId,
        p_service_name: data.service_name,
        p_project_description: data.project_description,
        p_estimated_budget: data.estimated_budget || null,
        p_preferred_contact_method: data.preferred_contact_method,
        p_preferred_completion_date: data.preferred_completion_date || null,
        p_attachment_path: safeAttachmentPath,
        p_attachment_name: safeAttachmentPath ? data.attachment_name || null : null,
        p_answers: data.answers,
        p_estimated_price_min: estimatedMin,
        p_estimated_price_max: estimatedMax,
        p_estimated_price_breakdown:
          combinedBreakdown.length > 0 ? combinedBreakdown : null,
      }
    );

    if (error || !rpcData || !Array.isArray(rpcData) || rpcData.length === 0) {
      return NextResponse.json(
        {
          error:
            'Unable to log your quotation request right now. Please try again.',
        },
        { status: 500 }
      );
    }

    const created = rpcData[0] as {
      reference_number: string;
      created_at: string;
    };

    const siteUrl = getSiteUrl();
    // Queue & dispatch branded quotation confirmation email via Resend outbox (idempotent)
    await dispatchLifecycleEmail({
      idempotencyKey: `quote_received:${created.reference_number}`,
      eventType: 'quote_received',
      templateKey: 'quote_received',
      recipientEmail: data.email,
      payload: {
        customerName: data.full_name,
        referenceNumber: created.reference_number,
        serviceName: data.service_name,
        actionUrl: `${siteUrl}/track-quotation?ref=${encodeURIComponent(created.reference_number)}&email=${encodeURIComponent(data.email)}`,
      },
    }).catch(() => {});

    return NextResponse.json(
      {
        referenceNumber: created.reference_number,
        createdAt: created.created_at,
        estimatedMin,
        estimatedMax,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Invalid quotation request payload.' },
      { status: 400 }
    );
  }
}
