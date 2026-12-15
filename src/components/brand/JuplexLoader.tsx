'use client';

import Image from 'next/image';
import { cn } from '@/lib/utils';

interface JuplexLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function JuplexLoader({
  label = 'Loading JUPLEX...',
  size = 'md',
  className,
}: JuplexLoaderProps) {
  const dims =
    size === 'sm'
      ? { ring: 'h-10 w-10', logo: 'h-7 w-7', sizes: '28px' }
      : size === 'lg'
        ? { ring: 'h-16 w-16', logo: 'h-11 w-11', sizes: '44px' }
        : { ring: 'h-12 w-12', logo: 'h-8 w-8', sizes: '32px' };

  return (
    <div
      className={cn('inline-flex flex-col items-center justify-center gap-3', className)}
      role="status"
      aria-live="polite"
    >
      <div className={cn('relative flex items-center justify-center', dims.ring)}>
        {/* Outer static track */}
        <span
          className="absolute inset-0 rounded-full border-2 border-royal-100"
          aria-hidden="true"
        />
        {/* GPU-friendly rotating royal-blue & gold progress arc */}
        <span
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-royal-600 border-r-gold-500 motion-reduce:animate-none"
          style={{ animationDuration: '0.95s' }}
          aria-hidden="true"
        />
        {/* Official JUPLEX Emblem */}
        <div
          className={cn(
            'relative overflow-hidden rounded-full border border-navy-900/15 bg-navy-950 shadow-xs',
            dims.logo
          )}
        >
          <Image
            src="/brand/juplex-mark.webp"
            alt="JUPLEX Engineering Technologies"
            fill
            sizes={dims.sizes}
            className="object-cover"
          />
        </div>
      </div>
      {label && (
        <span className="text-xs font-medium tracking-wide text-slate-600">
          {label}
        </span>
      )}
    </div>
  );
}
