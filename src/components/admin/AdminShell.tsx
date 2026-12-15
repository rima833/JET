'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Award,
  Briefcase,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FolderKanban,
  Images,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  MessageSquareText,
  Radio,
  Rocket,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import type { Profile } from '@/types/database';

interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
  adminOnly: boolean;
  group: 'Operations' | 'Customer Experience' | 'Studio & Content' | 'System';
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/admin',
    label: 'Overview',
    description: 'Live metrics, enquiries & quotation pipeline',
    icon: LayoutDashboard,
    adminOnly: false,
    group: 'Operations',
  },
  {
    href: '/admin/enquiries',
    label: 'Enquiries',
    description: 'Customer contact messages & follow-ups',
    icon: MessageSquareText,
    adminOnly: false,
    group: 'Operations',
  },
  {
    href: '/admin/quotes',
    label: 'Quote Requests',
    description: 'Review briefs, approve NGN quotes & upload PDFs',
    icon: FileSpreadsheet,
    adminOnly: false,
    group: 'Operations',
  },
  {
    href: '/admin/customers',
    label: 'Customers',
    description: 'Client profiles, lifecycle links & email preferences',
    icon: Users,
    adminOnly: false,
    group: 'Customer Experience',
  },
  {
    href: '/admin/projects',
    label: 'Client Projects',
    description: 'Active projects, weighted milestones & completion invites',
    icon: Rocket,
    adminOnly: false,
    group: 'Customer Experience',
  },
  {
    href: '/admin/reviews',
    label: 'Review Moderation',
    description: 'Moderate verified client ratings & publish testimonials',
    icon: Award,
    adminOnly: false,
    group: 'Customer Experience',
  },
  {
    href: '/admin/emails',
    label: 'Email Automation',
    description: 'Resend delivery logs, retries & lifecycle templates',
    icon: MailCheck,
    adminOnly: false,
    group: 'Customer Experience',
  },
  {
    href: '/admin/quotation-builder',
    label: 'Quotation Builder',
    description: 'Build custom quote forms & NGN pricing calculators',
    icon: SlidersHorizontal,
    adminOnly: true,
    group: 'Studio & Content',
  },
  {
    href: '/admin/hero-slides',
    label: 'Hero Slideshow',
    description: 'Manage homepage slideshow images & transitions',
    icon: Images,
    adminOnly: true,
    group: 'Studio & Content',
  },
  {
    href: '/admin/services',
    label: 'Services',
    description: 'Manage service catalog, FAQs & search keywords',
    icon: Briefcase,
    adminOnly: false,
    group: 'Studio & Content',
  },
  {
    href: '/admin/portfolio',
    label: 'Portfolio',
    description: 'Publish & feature completed JUPLEX projects',
    icon: FolderKanban,
    adminOnly: false,
    group: 'Studio & Content',
  },
  {
    href: '/admin/testimonials',
    label: 'Testimonials',
    description: 'Verify & publish genuine customer reviews',
    icon: Star,
    adminOnly: false,
    group: 'Studio & Content',
  },
  {
    href: '/admin/settings',
    label: 'Website Settings',
    description: 'Company profile, logo, contacts, WhatsApp & SEO',
    icon: Settings,
    adminOnly: true,
    group: 'System',
  },
];

const GROUPS: Array<NavItem['group']> = [
  'Operations',
  'Customer Experience',
  'Studio & Content',
  'System',
];

export function AdminShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<
    'connecting' | 'live' | 'offline'
  >('connecting');

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Global admin real-time notification channel with guaranteed cleanup
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('juplex-admin-live-alerts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'enquiries' },
        (payload) => {
          const rec = payload.new as {
            reference_number?: string;
            full_name?: string;
          };
          toast.info(
            `New enquiry ${rec.reference_number || ''} from ${rec.full_name || 'a visitor'}`
          );
          router.refresh();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'quote_requests' },
        (payload) => {
          const rec = payload.new as {
            reference_number?: string;
            full_name?: string;
          };
          toast.info(
            `New quote request ${rec.reference_number || ''} from ${rec.full_name || 'a client'}`
          );
          router.refresh();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'reviews' },
        (payload) => {
          const rec = payload.new as {
            display_name?: string;
            rating?: number;
          };
          toast.info(
            `New ${rec.rating || 5}-star review submitted by ${rec.display_name || 'a client'}`
          );
          router.refresh();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('live');
        else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          setRealtimeStatus('offline');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success('Signed out safely.');
    router.push('/admin/login');
    router.refresh();
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || profile.role === 'admin'
  );

  const currentNav =
    visibleNav.find((item) =>
      item.href === '/admin'
        ? pathname === '/admin'
        : pathname.startsWith(item.href)
    ) || visibleNav[0];

  const initials = (profile.full_name || profile.email || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-navy-950 text-slate-300">
      {/* Subtle top ambient brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-52 w-52 rounded-full bg-royal-600/20 blur-3xl"
      />

      {/* Brand Header */}
      <div className="relative flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo variant="light" href="/admin" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav
        className="relative flex-1 space-y-5 overflow-y-auto px-3 py-5"
        aria-label="Admin Navigation"
      >
        {GROUPS.map((groupName) => {
          const items = visibleNav.filter((i) => i.group === groupName);
          if (items.length === 0) return null;
          return (
            <div key={groupName}>
              <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                {groupName}
              </div>
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === '/admin'
                      ? pathname === '/admin'
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'group relative flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200',
                        active
                          ? 'bg-gradient-to-r from-royal-600 to-royal-500 text-white shadow-md shadow-royal-900/40'
                          : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                      )}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0 transition-colors',
                            active
                              ? 'text-gold-300'
                              : 'text-slate-400 group-hover:text-sky-300'
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Profile & Quick Actions Footer */}
      <div className="relative border-t border-white/10 bg-navy-950/80 p-3.5">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal-600 to-navy-800 text-xs font-bold text-white ring-1 ring-gold-400/40">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-bold text-white">
                {profile.full_name || 'Administrator'}
              </span>
              <Badge variant={profile.role === 'admin' ? 'gold' : 'royal'}>
                {profile.role}
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {profile.email}
            </p>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5 text-sky-300" />
            Live Site
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-100/80 via-slate-50 to-white">
      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 border-r border-navy-900/10 shadow-xl shadow-navy-950/10 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/65 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-2xs hover:bg-slate-50 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <span>JUPLEX Console</span>
                <ChevronRight className="h-3 w-3" />
                <span className="text-royal-600">
                  {currentNav?.group || 'Admin'}
                </span>
              </div>
              <div className="truncate font-display text-sm font-extrabold text-navy-900 sm:text-base">
                {currentNav?.label || 'Dashboard'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/request-a-quote"
              target="_blank"
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 shadow-2xs transition-colors hover:border-royal-300 hover:bg-royal-50/60 hover:text-royal-700 md:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-gold-500" />
              View Quote Wizard
            </Link>

            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-2xs',
                realtimeStatus === 'live'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border border-slate-200 bg-slate-100 text-slate-600'
              )}
              title="Supabase Realtime Live Sync Status"
            >
              <Radio
                className={cn(
                  'h-3 w-3',
                  realtimeStatus === 'live' && 'animate-pulse text-emerald-600'
                )}
              />
              <span className="hidden sm:inline">
                {realtimeStatus === 'live' ? 'Realtime Live' : 'Connecting...'}
              </span>
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
