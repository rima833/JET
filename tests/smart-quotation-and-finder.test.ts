import { describe, it, expect } from 'vitest';
import { calculatePricingEstimate } from '@/lib/pricing';
import { findMatchingServices } from '@/lib/service-finder';
import { buildOfficialQuotationPdf } from '@/lib/pdf';
import {
  generateSixDigitCode,
  hashTrackingSecret,
} from '@/lib/tracking-auth';
import type { QuotationPricingRule, Service } from '@/types/database';

describe('Optional NGN Pricing Engine', () => {
  const tshirtRule: QuotationPricingRule = {
    id: 'rule-1',
    template_id: 'tpl-1',
    service_id: null,
    is_enabled: true,
    currency: 'NGN',
    base_price: 5000,
    minimum_charge: 15000,
    quantity_field_key: 'quantity',
    unit_price: 5000,
    option_modifiers: {
      garment_type: { polo: 2000 },
    },
    quantity_discounts: [{ min_qty: 20, discount_percent: 10 }],
    formula_notes: 'Automated estimate only.',
    updated_at: '2026-12-11T00:00:00Z',
  };

  it('returns null when pricing rules are disabled', () => {
    expect(
      calculatePricingEstimate({ ...tshirtRule, is_enabled: false }, { quantity: 25 })
    ).toBeNull();
  });

  it('calculates base, quantity, option modifiers, and volume discounts in NGN', () => {
    const est = calculatePricingEstimate(tshirtRule, {
      quantity: 20,
      garment_type: 'polo',
    });
    expect(est).not.toBeNull();
    // Base 5,000 + (20 * 5,000 = 100,000) + (20 * 2,000 = 40,000) = 145,000 subtotal
    // 10% discount = 14,500 -> 130,500 estimatedTotal
    expect(est?.subtotal).toBe(145000);
    expect(est?.discountPercent).toBe(10);
    expect(est?.estimatedTotal).toBe(130500);
    expect(est?.minEstimate).toBeLessThan(est!.estimatedTotal);
    expect(est?.maxEstimate).toBeGreaterThan(est!.estimatedTotal);
  });

  it('enforces minimum charge floor on tiny quantities', () => {
    const est = calculatePricingEstimate(tshirtRule, { quantity: 1 });
    expect(est?.estimatedTotal).toBe(15000);
  });
});

describe('Smart Service Finder', () => {
  const sampleServices: Service[] = [
    {
      id: 'svc-1',
      title: 'Computer Diagnostics, Repair & Maintenance',
      slug: 'computer-repair-and-maintenance',
      category: 'Technology & IT Services',
      category_id: null,
      short_description: 'Laptop and desktop troubleshooting and SSD upgrades.',
      full_description: 'Full workstation diagnostics in Abuja.',
      image_url: null,
      icon: 'Wrench',
      features: ['SSD upgrades', 'Screen replacement'],
      benefits: [],
      use_cases: [],
      process_steps: [],
      gallery: [],
      faqs: [],
      keywords: ['laptop repair', 'ssd upgrade'],
      synonyms: ['fix my slow laptop', 'broken screen'],
      is_featured: true,
      is_published: true,
      display_order: 1,
      seo_title: null,
      seo_description: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 'svc-2',
      title: 'Unpublished Internal Draft Service',
      slug: 'draft-service',
      category: 'Digital Development',
      category_id: null,
      short_description: 'Fix my slow laptop draft',
      full_description: 'Draft only',
      image_url: null,
      icon: 'Code2',
      features: [],
      benefits: [],
      use_cases: [],
      process_steps: [],
      gallery: [],
      faqs: [],
      keywords: ['laptop repair'],
      synonyms: ['fix my slow laptop'],
      is_featured: false,
      is_published: false,
      display_order: 2,
      seo_title: null,
      seo_description: null,
      created_at: '',
      updated_at: '',
    },
  ];

  it('matches natural-language synonyms and excludes unpublished services', () => {
    const matches = findMatchingServices('Please help fix my slow laptop', sampleServices);
    expect(matches).toHaveLength(1);
    expect(matches[0].service.slug).toBe('computer-repair-and-maintenance');
  });
});

describe('Official Quotation PDF & Tracking Crypto', () => {
  it('generates a valid PDF 1.4 document with reference number and NGN amount', () => {
    const buf = buildOfficialQuotationPdf({
      referenceNumber: 'JX-QT-2026-48291',
      clientName: 'Ibrahim Musa',
      companyName: 'Abuja Tech Hub',
      clientEmail: 'ibrahim@example.com',
      clientPhone: '+234 813 119 6746',
      serviceName: 'Website Development',
      approvedAmountNgn: 350000,
      validUntil: '2026-12-31',
      projectDescription: 'Corporate website with CMS and quotation tracking.',
    });
    const text = buf.toString('utf8');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('JX-QT-2026-48291');
    expect(text).toContain('NGN 350,000.00');
    expect(text.endsWith('%%EOF')).toBe(true);
  });

  it('produces 6-digit numeric OTPs and deterministic HMAC hashes', () => {
    const code = generateSixDigitCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(hashTrackingSecret(code)).toBe(hashTrackingSecret(code));
    expect(hashTrackingSecret(code)).not.toBe(code);
  });
});
