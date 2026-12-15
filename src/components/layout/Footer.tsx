import Link from 'next/link';
import { Mail, MapPin, MessageCircle, Phone, ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { SiteSettings } from '@/types/database';

export function Footer({ settings }: { settings: SiteSettings }) {
  const { company_info, footer_info, social_links } = settings;
  const currentYear = new Date().getFullYear();
  const whatsappUrl = buildWhatsAppUrl({
    phone: company_info.whatsapp_number,
    type: 'general',
  });

  const activeSocials = [
    { label: 'Facebook', url: social_links.facebook },
    { label: 'Instagram', url: social_links.instagram },
    { label: 'LinkedIn', url: social_links.linkedin },
    { label: 'X / Twitter', url: social_links.twitter },
  ].filter((item) => Boolean(item.url?.trim()));

  return (
    <footer className="border-t border-navy-800 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <BrandLogo
              logoUrl={company_info.logo_url}
              companyName={company_info.company_name}
              variant="light"
            />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">
              {footer_info.description}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <Link
                href="/request-quote"
                className="inline-flex items-center gap-1.5 rounded-lg border border-gold-500/35 bg-gold-500/10 px-4 py-2 text-xs font-semibold text-gold-400 transition-colors hover:bg-gold-500/20"
              >
                Request a Quote
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Company Links */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Company
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link href="/" className="transition-colors hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition-colors hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/services" className="transition-colors hover:text-white">
                  Services
                </Link>
              </li>
              <li>
                <Link href="/portfolio" className="transition-colors hover:text-white">
                  Portfolio
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition-colors hover:text-white">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Service Divisions */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Core Divisions
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link
                  href="/services#technology-it-services"
                  className="transition-colors hover:text-white"
                >
                  Technology &amp; IT Services
                </Link>
              </li>
              <li>
                <Link
                  href="/services#graphics-multimedia"
                  className="transition-colors hover:text-white"
                >
                  Graphics &amp; Multimedia
                </Link>
              </li>
              <li>
                <Link
                  href="/services#printing-customisation"
                  className="transition-colors hover:text-white"
                >
                  Printing &amp; Customisation
                </Link>
              </li>
              <li>
                <Link
                  href="/services#digital-development"
                  className="transition-colors hover:text-white"
                >
                  Digital Development
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Abuja Office &amp; Contact
            </h3>
            <ul className="mt-4 space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <span>{company_info.address}</span>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <div className="flex flex-col gap-1">
                  <a
                    href={`tel:${company_info.phone_primary.replace(/\s+/g, '')}`}
                    className="transition-colors hover:text-white"
                  >
                    {company_info.phone_primary}
                  </a>
                  {company_info.phone_secondary && (
                    <a
                      href={`tel:${company_info.phone_secondary.replace(/\s+/g, '')}`}
                      className="transition-colors hover:text-white"
                    >
                      {company_info.phone_secondary}
                    </a>
                  )}
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <a
                  href={`mailto:${company_info.email}`}
                  className="break-all transition-colors hover:text-white"
                >
                  {company_info.email}
                </a>
              </li>
            </ul>

            {activeSocials.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-3">
                {activeSocials.map((social) => (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-slate-400 underline-offset-4 hover:text-white hover:underline"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy; {currentYear} {footer_info.copyright}
          </p>
          <div className="flex items-center gap-6">
            <Link href="/request-a-quote" className="hover:text-slate-300">
              Request a Quote
            </Link>
            <Link href="/track-quotation" className="hover:text-slate-300">
              Track Quotation
            </Link>
            <Link href="/admin" className="hover:text-slate-300">
              Staff Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
