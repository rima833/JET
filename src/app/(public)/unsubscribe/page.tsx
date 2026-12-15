import Link from 'next/link';
import { CheckCircle2, MailX } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { buttonVariants } from '@/components/ui/Button';

export const dynamic = 'force-dynamic';

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  let unsubscribed = false;

  if (token && token.length >= 16) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.rpc('unsubscribe_marketing_by_token', {
      p_unsubscribe_token: token,
    });
    unsubscribed = Boolean(data);
  }

  return (
    <section className="bg-slate-50 py-20">
      <div className="mx-auto max-w-lg px-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-royal-50 text-royal-600">
            {unsubscribed ? (
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            ) : (
              <MailX className="h-7 w-7 text-slate-400" />
            )}
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
            {unsubscribed
              ? 'Marketing Emails Unsubscribed'
              : 'Unsubscribe Link Unavailable'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {unsubscribed
              ? 'You have been removed from optional promotional emails from JUPLEX Engineering Technologies. Essential security and quotation transaction alerts remain unaffected.'
              : 'This unsubscribe link is invalid or has already been processed. You can also manage all communication preferences inside your verified Quotation Tracking Portal.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/track-quotation"
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              Open Tracking Portal
            </Link>
            <Link
              href="/"
              className={buttonVariants({ variant: 'outline', size: 'md' })}
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
