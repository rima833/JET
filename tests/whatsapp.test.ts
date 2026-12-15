import { describe, it, expect } from 'vitest';
import { buildWhatsAppUrl, sanitizeWhatsAppNumber } from '@/lib/whatsapp';

describe('WhatsApp Click-to-Chat Builder', () => {
  it('normalises local Nigerian numbers to 234 format', () => {
    expect(sanitizeWhatsAppNumber('0813 119 6746')).toBe('2348131196746');
    expect(sanitizeWhatsAppNumber('+234 706 056 7594')).toBe('2347060567594');
  });

  it('builds pre-filled service enquiry links', () => {
    const url = buildWhatsAppUrl({
      phone: '+234 813 119 6746',
      type: 'service',
      serviceName: 'DTF Printing',
    });
    expect(url).toContain('https://wa.me/2348131196746?text=');
    expect(decodeURIComponent(url)).toContain('DTF Printing');
  });

  it('includes quotation reference number when provided', () => {
    const url = buildWhatsAppUrl({
      phone: '2348131196746',
      type: 'quote',
      referenceNumber: 'JUP-QT-2026-1001',
    });
    expect(decodeURIComponent(url)).toContain('JUP-QT-2026-1001');
  });
});
