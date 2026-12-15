import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { ContactForm } from '@/components/forms/ContactForm';
import { Badge } from '@/components/ui/Badge';
import { getSiteSettings } from '@/lib/data';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Contact JUPLEX Engineering Technologies in Abuja, Nigeria by phone, email, WhatsApp, or our online enquiry form.',
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const [settings, query] = await Promise.all([
    getSiteSettings(),
    searchParams,
  ]);

  const { company_info } = settings;
  const whatsappUrl = buildWhatsAppUrl({
    phone: company_info.whatsapp_number,
    type: 'general',
  });

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 py-20 text-white">
        <div className="bg-navy-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="gold">Contact JUPLEX</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Let&apos;s discuss your project or technical requirements.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-300">
            Reach our Abuja team directly by phone, email, or WhatsApp—or send a
            tracked enquiry using the form below.
          </p>
        </div>
      </section>

      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            {/* Direct Contact Info */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-7">
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Official Contact Channels
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Direct business enquiries for IT services, creative branding,
                  commercial printing, and software engineering.
                </p>

                <ul className="mt-6 space-y-5 text-sm">
                  <li className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-royal-50 text-royal-600">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-navy-900">
                        Phone Lines
                      </div>
                      <a
                        href={`tel:${company_info.phone_primary.replace(/\s+/g, '')}`}
                        className="mt-0.5 block text-slate-600 hover:text-royal-600"
                      >
                        {company_info.phone_primary}
                      </a>
                      {company_info.phone_secondary && (
                        <a
                          href={`tel:${company_info.phone_secondary.replace(/\s+/g, '')}`}
                          className="block text-slate-600 hover:text-royal-600"
                        >
                          {company_info.phone_secondary}
                        </a>
                      )}
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-royal-50 text-royal-600">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-navy-900">Email</div>
                      <a
                        href={`mailto:${company_info.email}`}
                        className="mt-0.5 block break-all text-slate-600 hover:text-royal-600"
                      >
                        {company_info.email}
                      </a>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-royal-50 text-royal-600">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-navy-900">
                        Location
                      </div>
                      <p className="mt-0.5 text-slate-600">
                        {company_info.address}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-royal-50 text-royal-600">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-navy-900">
                        Business Hours
                      </div>
                      <p className="mt-0.5 text-slate-600">
                        {company_info.working_hours}
                      </p>
                    </div>
                  </li>
                </ul>

                <div className="mt-7 flex flex-col gap-3 border-t border-slate-200 pt-6">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Open WhatsApp Click-to-Chat
                  </a>
                  <Link
                    href="/request-quote"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-navy-900 transition-colors hover:border-royal-600 hover:text-royal-600"
                  >
                    Need a Formal Quotation?
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
                <h2 className="font-display text-2xl font-bold text-navy-900">
                  Send Us an Enquiry
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Every submission generates a unique reference number and goes
                  directly into our live client service queue.
                </p>

                <div className="mt-6">
                  <ContactForm
                    defaultSubject={query.subject || ''}
                    whatsappNumber={company_info.whatsapp_number}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Abuja Location Map */}
          <div className="mt-16 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-5 w-5 text-royal-600" />
                <div>
                  <h2 className="font-display text-base font-bold text-navy-900">
                    Serving Abuja, Federal Capital Territory, Nigeria
                  </h2>
                  <p className="text-xs text-slate-500">
                    On-site IT support, print delivery, and consultations across
                    Abuja FCT
                  </p>
                </div>
              </div>
              <a
                href="https://maps.google.com/?q=Abuja,Nigeria"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-royal-600 hover:underline"
              >
                Open in Google Maps
              </a>
            </div>
            <iframe
              title="Abuja, Nigeria location map for JUPLEX Engineering Technologies"
              src="https://www.openstreetmap.org/export/embed.html?bbox=7.3500%2C8.9800%2C7.6000%2C9.1500&layer=mapnik&marker=9.0579%2C7.4951"
              className="h-80 w-full border-0"
              loading="lazy"
            />
          </div>
        </div>
      </section>
    </>
  );
}
