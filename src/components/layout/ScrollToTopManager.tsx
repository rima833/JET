'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Global scroll-to-top manager mounted once in RootLayout:
 * 1. Smoothly scrolls back to the top (0, 0) on every route navigation (unless an explicit #hash target exists).
 * 2. Smoothly scrolls to the top when clicking any internal link to the current page (e.g., Navbar / Logo / Footer links)
 *    or any button tagged with data-scroll-top="true".
 * 3. Renders a floating JUPLEX "Back to Top" button with a live circular scroll-progress indicator anywhere on the site.
 */
export function ScrollToTopManager() {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const prevPathRef = useRef<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const scrollToTop = (instant = false) => {
    if (typeof window === 'undefined') return;
    const behavior: ScrollBehavior =
      instant || prefersReducedMotion ? 'auto' : 'smooth';
    window.scrollTo({ top: 0, left: 0, behavior });
    document.documentElement.scrollTo?.({ top: 0, left: 0, behavior });
  };

  // 1. Scroll to top whenever the route pathname changes
  useEffect(() => {
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    // Respect explicit in-page #section anchor links
    if (typeof window !== 'undefined' && window.location.hash) {
      const targetId = window.location.hash.slice(1);
      if (targetId && document.getElementById(targetId)) {
        return;
      }
    }

    // Run on next animation frame so Next.js finishes committing the new page layout
    const raf = window.requestAnimationFrame(() => {
      scrollToTop(false);
    });
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // 2. Global click delegation for same-page links & data-scroll-top triggers
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      // Explicit button/element trigger
      const scrollTrigger = target.closest<HTMLElement>('[data-scroll-top="true"]');
      if (scrollTrigger) {
        window.requestAnimationFrame(() => scrollToTop(false));
        return;
      }

      // Internal <a> link click (Next.js <Link> renders an <a>)
      const anchor = target.closest<HTMLAnchorElement>('a[href]');
      if (!anchor) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        // Skip anchor links targeting an ID on the page
        if (url.hash && url.hash.length > 1) return;

        // If clicking a link to the current route, smoothly scroll back to top immediately
        if (url.pathname === window.location.pathname) {
          scrollToTop(false);
        }
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener('click', handleClick, { passive: true });
    return () => document.removeEventListener('click', handleClick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReducedMotion]);

  // 3. Track scroll position for floating Back-to-Top button + circular progress ring
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        setVisible(scrollTop > 260);
        setProgress(
          maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0
        );
        ticking = false;
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isAdminRoute = pathname?.startsWith('/admin');
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={() => scrollToTop(false)}
          aria-label="Scroll back to top"
          title="Back to top"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.9 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            'group fixed right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-navy-900/95 text-white shadow-lg shadow-navy-950/30 backdrop-blur-md transition-colors hover:bg-royal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 cursor-pointer',
            isAdminRoute ? 'bottom-6' : 'bottom-20'
          )}
        >
          {/* Circular scroll progress ring */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            viewBox="0 0 44 44"
          >
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2.5"
            />
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <ArrowUp className="relative h-4 w-4 text-white transition-transform duration-200 group-hover:-translate-y-0.5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
