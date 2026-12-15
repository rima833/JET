'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Menu, Phone, X } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { SiteSettings } from '@/types/database';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About Us' },
  { href: '/services', label: 'Services' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/track-quotation', label: 'Track Quote' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar({ settings }: { settings: SiteSettings }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const { company_info } = settings;

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full transition-all duration-200',
        scrolled
          ? 'border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-md'
          : 'border-b border-slate-100 bg-white'
      )}
    >
      {/* Top corporate utility bar */}
      <div className="hidden border-b border-slate-100 bg-navy-900 text-xs text-slate-300 lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-2">
          <div className="flex items-center gap-6">
            <span>{company_info.city}</span>
            <span className="text-slate-600">|</span>
            <span>{company_info.working_hours}</span>
          </div>
          <div className="flex items-center gap-5">
            <a
              href={`tel:${company_info.phone_primary.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 text-slate-200 transition-colors hover:text-gold-400"
            >
              <Phone className="h-3.5 w-3.5 text-gold-400" />
              {company_info.phone_primary}
            </a>
            <a
              href={`mailto:${company_info.email}`}
              className="text-slate-200 transition-colors hover:text-gold-400"
            >
              {company_info.email}
            </a>
          </div>
        </div>
      </div>

      {/* Primary navigation */}
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6">
        <BrandLogo
          logoUrl={company_info.logo_url}
          companyName={company_info.company_name}
          variant="dark"
        />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main Navigation">
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === '/'
                ? pathname === '/'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'text-royal-600'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-navy-900'
                )}
              >
                {link.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-royal-600"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/request-a-quote"
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            Request a Quote
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-slate-200 bg-white md:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {NAV_LINKS.map((link) => {
                const isActive =
                  link.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      'block rounded-lg px-3.5 py-2.5 text-base font-medium transition-colors',
                      isActive
                        ? 'bg-royal-50 text-royal-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}

              <div className="border-t border-slate-100 pt-4">
                <Link
                  href="/request-quote"
                  className={cn(
                    buttonVariants({ variant: 'primary', size: 'md' }),
                    'w-full'
                  )}
                >
                  Request a Quote
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <div className="mt-4 flex flex-col gap-1.5 text-xs text-slate-600">
                  <a
                    href={`tel:${company_info.phone_primary.replace(/\s+/g, '')}`}
                    className="font-medium text-navy-900"
                  >
                    {company_info.phone_primary}
                  </a>
                  <a href={`mailto:${company_info.email}`}>
                    {company_info.email}
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
