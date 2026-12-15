import { describe, it, expect } from 'vitest';
import {
  enquirySchema,
  quoteRequestSchema,
  serviceFormSchema,
  projectFormSchema,
} from '@/lib/validations';
import { formatNGN, slugify } from '@/lib/utils';

describe('Validation Schemas', () => {
  it('accepts a valid customer enquiry', () => {
    const result = enquirySchema.safeParse({
      full_name: 'Chinedu Okafor',
      email: 'chinedu@example.com',
      phone: '+234 813 119 6746',
      subject: 'Office workstation maintenance',
      message: 'We have 8 laptops in Wuse II requiring SSD upgrades and diagnostics.',
      website: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid email and too-short enquiry message', () => {
    const result = enquirySchema.safeParse({
      full_name: 'A',
      email: 'invalid-email',
      phone: '123',
      subject: 'Hi',
      message: 'Too short',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a valid quotation request with optional fields empty', () => {
    const result = quoteRequestSchema.safeParse({
      full_name: 'Fatima Suleiman',
      company_name: '',
      email: 'fatima@example.com',
      phone: '+234 706 056 7594',
      service_id: '',
      service_name: 'DTF Printing, Apparel & Jersey Customisation',
      project_description:
        'We need 40 custom branded polo shirts with front crest and back print for a corporate retreat in Abuja.',
      estimated_budget: '₦150,000 – ₦500,000',
      preferred_contact_method: 'whatsapp',
      preferred_completion_date: '2026-12-28',
      attachment_path: '',
      attachment_name: '',
      website: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid slugs in service and project CMS schemas', () => {
    const badService = serviceFormSchema.safeParse({
      title: 'Test Service',
      slug: 'Invalid Slug With Spaces!',
      category: 'Digital Development',
      short_description: 'Short description for testing validation rules.',
      full_description: 'Full detailed service description for testing validation rules.',
    });
    expect(badService.success).toBe(false);

    const badProject = projectFormSchema.safeParse({
      title: 'Test Project',
      slug: 'UPPERCASE_BAD',
      category: 'Digital Development',
      description: 'Detailed project description for testing validation.',
    });
    expect(badProject.success).toBe(false);
  });
});

describe('Utility Helpers', () => {
  it('generates clean URL slugs', () => {
    expect(slugify('DTF Printing & Jersey Customisation!')).toBe(
      'dtf-printing-jersey-customisation'
    );
  });

  it('formats Nigerian Naira currency values cleanly', () => {
    expect(formatNGN(null)).toBe('Not quoted');
    expect(formatNGN(250000)).toContain('250,000');
  });
});
