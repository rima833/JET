const DEFAULT_WHATSAPP = '2347060567594';

export function sanitizeWhatsAppNumber(phone?: string): string {
  const digits = (phone || DEFAULT_WHATSAPP).replace(/\D/g, '');
  if (!digits) return DEFAULT_WHATSAPP;
  if (digits.startsWith('0') && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}

export function buildWhatsAppUrl(params: {
  phone?: string;
  type: 'general' | 'service' | 'quote';
  serviceName?: string;
  referenceNumber?: string;
}): string {
  const number = sanitizeWhatsAppNumber(params.phone);
  let text = '';

  switch (params.type) {
    case 'service':
      text = params.serviceName
        ? `Hello JUPLEX Engineering Technologies, I would like to enquire about your "${params.serviceName}" service in Abuja.`
        : 'Hello JUPLEX Engineering Technologies, I would like to enquire about your services in Abuja.';
      break;
    case 'quote':
      text = params.referenceNumber
        ? `Hello JUPLEX Engineering Technologies, I just submitted a quotation request (Ref: ${params.referenceNumber})${params.serviceName ? ` for ${params.serviceName}` : ''} and would like to follow up.`
        : `Hello JUPLEX Engineering Technologies, I would like to request a quotation${params.serviceName ? ` for ${params.serviceName}` : ''}.`;
      break;
    default:
      text =
        'Hello JUPLEX Engineering Technologies, I am reaching out via your website to make an enquiry.';
      break;
  }

  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
