function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars = 76): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!word) continue;
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildOfficialQuotationPdf(params: {
  referenceNumber: string;
  clientName: string;
  companyName?: string | null;
  clientEmail: string;
  clientPhone: string;
  serviceName: string;
  approvedAmountNgn: number;
  validUntil?: string | null;
  approvedAt?: string | null;
  projectDescription: string;
  customerUpdate?: string | null;
  decision?: string | null;
}): Buffer {
  const amountFormatted = `NGN ${params.approvedAmountNgn.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const commands: string[] = [];
  // Navy Header Bar
  commands.push('0.039 0.086 0.157 rg');
  commands.push('0 742 595 100 re f');
  // Gold Accent Strip
  commands.push('0.851 0.467 0.024 rg');
  commands.push('0 738 595 4 re f');

  // Header Typography
  commands.push('BT');
  commands.push('1 1 1 rg');
  commands.push('/F2 18 Tf 48 802 Td (JUPLEX ENGINEERING TECHNOLOGIES) Tj');
  commands.push('0.984 0.749 0.141 rg');
  commands.push('/F1 10 Tf 0 -18 Td (OFFICIAL COMMERCIAL QUOTATION  |  ABUJA, NIGERIA) Tj');
  commands.push('0.85 0.90 0.96 rg');
  commands.push('/F1 9 Tf 0 -16 Td (Phone: +234 813 119 6746  |  WhatsApp: +234 706 056 7594  |  juplexcreation@gmail.com) Tj');
  commands.push('ET');

  let y = 706;
  const writeLine = (
    text: string,
    opts?: { bold?: boolean; size?: number; color?: string; indent?: number; gap?: number }
  ) => {
    const font = opts?.bold ? '/F2' : '/F1';
    const size = opts?.size ?? 10;
    const color = opts?.color ?? '0.06 0.09 0.16 rg';
    const x = opts?.indent ?? 48;
    commands.push('BT');
    commands.push(color);
    commands.push(`${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj`);
    commands.push('ET');
    y -= opts?.gap ?? size + 6;
  };

  writeLine(`Quotation Reference: ${params.referenceNumber}`, {
    bold: true,
    size: 13,
    color: '0.114 0.306 0.847 rg',
    gap: 20,
  });
  writeLine(
    `Issued Date: ${params.approvedAt ? new Date(params.approvedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)}`
  );
  if (params.validUntil) {
    writeLine(`Valid Until: ${params.validUntil}`);
  }
  if (params.decision) {
    writeLine(`Client Decision Status: ${params.decision.toUpperCase()}`, {
      bold: true,
    });
  }

  y -= 8;
  commands.push('0.88 0.91 0.94 RG 1 w 48 ' + y + ' m 547 ' + y + ' l S');
  y -= 20;

  writeLine('PREPARED FOR', { bold: true, size: 9, color: '0.39 0.45 0.55 rg' });
  writeLine(params.clientName, { bold: true, size: 11 });
  if (params.companyName) writeLine(params.companyName);
  writeLine(`Email: ${params.clientEmail}   |   Phone: ${params.clientPhone}`);

  y -= 10;
  writeLine('SERVICE & APPROVED QUOTATION AMOUNT', {
    bold: true,
    size: 9,
    color: '0.39 0.45 0.55 rg',
  });
  writeLine(`Service Requested: ${params.serviceName}`, { bold: true, size: 11 });

  // Highlighted NGN Amount Box
  const boxTop = y + 4;
  commands.push('0.937 0.965 1 rg');
  commands.push(`48 ${boxTop - 36} 499 36 re f`);
  commands.push('0.114 0.306 0.847 RG 1 w');
  commands.push(`48 ${boxTop - 36} 499 36 re S`);
  y -= 20;
  writeLine(`Approved Total Quotation: ${amountFormatted}`, {
    bold: true,
    size: 14,
    color: '0.039 0.086 0.157 rg',
    indent: 62,
    gap: 30,
  });

  writeLine('PROJECT SCOPE SUMMARY', {
    bold: true,
    size: 9,
    color: '0.39 0.45 0.55 rg',
  });
  for (const line of wrapText(params.projectDescription, 82).slice(0, 10)) {
    writeLine(line, { size: 9.5, gap: 14 });
  }

  if (params.customerUpdate) {
    y -= 8;
    writeLine('NOTES FROM JUPLEX ENGINEERING TECHNOLOGIES', {
      bold: true,
      size: 9,
      color: '0.39 0.45 0.55 rg',
    });
    for (const line of wrapText(params.customerUpdate, 82).slice(0, 6)) {
      writeLine(line, { size: 9.5, gap: 14 });
    }
  }

  // Footer
  commands.push('0.88 0.91 0.94 RG 0.7 w 48 64 m 547 64 l S');
  commands.push('BT');
  commands.push('0.40 0.45 0.55 rg');
  commands.push(
    '/F1 8.5 Tf 48 48 Td (This quotation is issued by JUPLEX Engineering Technologies, Abuja, Nigeria. Acceptance must be confirmed in the Tracking Portal.) Tj'
  );
  commands.push('ET');

  const stream = commands.join('\n');
  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return Buffer.from(pdf, 'utf8');
}
