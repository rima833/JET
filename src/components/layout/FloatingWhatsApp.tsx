'use client';

import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

export function FloatingWhatsApp({ phone }: { phone: string }) {
  const url = buildWhatsAppUrl({ phone, type: 'general' });

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open WhatsApp to chat with JUPLEX Engineering Technologies"
      title="Open WhatsApp chat with JUPLEX"
      className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/25 transition-all hover:bg-emerald-700 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
