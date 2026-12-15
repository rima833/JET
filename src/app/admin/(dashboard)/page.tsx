import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { LiveOverview } from '@/components/admin/LiveOverview';
import type { AdminActivityLog, Enquiry, QuoteRequest } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  await requireStaff();
  const supabase = await createServerSupabaseClient();

  const [
    { count: totalEnquiries },
    { count: newEnquiries },
    { count: totalQuotes },
    { count: pendingQuotes },
    { count: acceptedQuotes },
    { count: activeClientProjects },
    { count: completedClientProjects },
    { count: pendingReviews },
    { count: publishedTestimonials },
    { count: failedEmails },
    { count: publishedServices },
    { count: totalPortfolioProjects },
    { data: recentEnquiries },
    { data: recentQuotes },
    { data: activityLogs },
  ] = await Promise.all([
    supabase.from('enquiries').select('*', { count: 'exact', head: true }),
    supabase
      .from('enquiries')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'new'),
    supabase.from('quote_requests').select('*', { count: 'exact', head: true }),
    supabase
      .from('quote_requests')
      .select('*', { count: 'exact', head: true })
      .in('tracking_status', [
        'submitted',
        'under_review',
        'awaiting_information',
        'preparing_quotation',
      ]),
    supabase
      .from('quote_requests')
      .select('*', { count: 'exact', head: true })
      .eq('tracking_status', 'accepted'),
    supabase
      .from('client_projects')
      .select('*', { count: 'exact', head: true })
      .not('status', 'in', '(completed,cancelled)'),
    supabase
      .from('client_projects')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'completed'),
    supabase
      .from('reviews')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending_review'),
    supabase
      .from('testimonials')
      .select('*', { count: 'exact', head: true })
      .eq('is_published', true),
    supabase
      .from('email_notifications')
      .select('*', { count: 'exact', head: true })
      .in('status', ['failed', 'bounced']),
    supabase
      .from('services')
      .select('*', { count: 'exact', head: true })
      .eq('is_published', true),
    supabase.from('projects').select('*', { count: 'exact', head: true }),
    supabase
      .from('enquiries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('quote_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  return (
    <LiveOverview
      initialStats={{
        totalEnquiries: totalEnquiries ?? 0,
        newEnquiries: newEnquiries ?? 0,
        totalQuotes: totalQuotes ?? 0,
        pendingQuotes: pendingQuotes ?? 0,
        acceptedQuotes: acceptedQuotes ?? 0,
        activeClientProjects: activeClientProjects ?? 0,
        completedClientProjects: completedClientProjects ?? 0,
        pendingReviews: pendingReviews ?? 0,
        publishedTestimonials: publishedTestimonials ?? 0,
        failedEmails: failedEmails ?? 0,
        publishedServices: publishedServices ?? 0,
        totalProjects: totalPortfolioProjects ?? 0,
      }}
      initialEnquiries={(recentEnquiries || []) as Enquiry[]}
      initialQuotes={(recentQuotes || []) as QuoteRequest[]}
      initialLogs={(activityLogs || []) as AdminActivityLog[]}
    />
  );
}
