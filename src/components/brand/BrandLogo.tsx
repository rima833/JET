import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  logoUrl?: string;
  companyName?: string;
  variant?: 'light' | 'dark';
  mode?: 'lockup' | 'full';
  href?: string;
  className?: string;
}

export function BrandLogo({
  logoUrl,
  companyName = 'JUPLEX Engineering Technologies',
  variant = 'dark',
  mode = 'lockup',
  href = '/',
  className,
}: BrandLogoProps) {
  const isLight = variant === 'light';
  const customLogo = logoUrl?.trim();

  const content =
    mode === 'full' ? (
      <div className={cn('inline-flex flex-col items-center gap-2', className)}>
        {customLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={customLogo}
            alt={companyName}
            className="h-20 w-auto max-w-[200px] rounded-xl object-contain"
          />
        ) : (
          <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-gold-400/35 bg-navy-950 shadow-xl shadow-black/30">
            <Image
              src="/brand/juplex-logo.webp"
              alt={companyName}
              fill
              sizes="96px"
              priority
              className="object-cover"
            />
          </div>
        )}
      </div>
    ) : (
      <div className={cn('inline-flex items-center gap-3', className)}>
        {customLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={customLogo}
            alt={companyName}
            className="h-10 w-auto max-w-[160px] rounded-lg object-contain"
          />
        ) : (
          <>
            <div
              className={cn(
                'relative h-10 w-10 shrink-0 overflow-hidden rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-[1.03]',
                isLight
                  ? 'border border-gold-400/35 bg-navy-900'
                  : 'border border-navy-900/15 bg-navy-950 ring-1 ring-gold-500/25'
              )}
            >
              <Image
                src="/brand/juplex-mark.webp"
                alt={`${companyName} official emblem`}
                fill
                sizes="40px"
                priority
                className="object-cover"
              />
            </div>
            <div className="flex flex-col leading-none">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'font-display text-lg font-extrabold tracking-tight sm:text-xl',
                    isLight ? 'text-white' : 'text-navy-900'
                  )}
                >
                  JUPLEX
                </span>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-gold-500"
                  aria-hidden="true"
                />
              </div>
              <span
                className={cn(
                  'mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em]',
                  isLight ? 'text-slate-300' : 'text-slate-500'
                )}
              >
                Innovation Without Boundaries
              </span>
            </div>
          </>
        )}
      </div>
    );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-royal-600"
    >
      {content}
    </Link>
  );
}
