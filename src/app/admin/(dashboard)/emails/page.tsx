import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { getResendConfig } from '@/lib/email-service';
import { getSiteUrl } from '@/lib/utils';
import { EmailAutomationManager } from '@/components/admin/EmailAutomationManager';
import type {
  EmailNotificationRecord,
  EmailTemplateRecord,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminEmailsPage() {
  const profile = await requireStaff();
  const supabase = await createServerSupabaseClient();
  const resendConfig = getResendConfig();

  const [{ data: logs }, { data: templates }] = await Promise.all([
    supabase
      .from('email_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150),
    supabase
      .from('email_templates')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
  ]);

  return (
    <EmailAutomationManager
      initialLogs={(logs || []) as EmailNotificationRecord[]}
      initialTemplates={(templates || []) as EmailTemplateRecord[]}
      resendStatus={{
        configured: resendConfig.configured,
        webhookConfigured: resendConfig.webhookConfigured,
        fromEmail: resendConfig.from,
        replyTo: resendConfig.replyTo,
        webhookUrl: `${getSiteUrl()}/api/webhooks/resend`,
      }}
      userRole={profile.role}
    />
  );
}
