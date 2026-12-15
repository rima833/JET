import type { Metadata } from 'next';
import { SubmitReviewClient } from '@/components/reviews/SubmitReviewClient';

export const metadata: Metadata = {
  title: 'Share Your Experience | JUPLEX Engineering Technologies',
  description:
    'Rate your completed JUPLEX project and share verified feedback with our team.',
  robots: { index: false, follow: false },
};

export default async function SubmitReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="min-h-[82vh] bg-gradient-to-b from-slate-50 via-white to-slate-50 py-12 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <SubmitReviewClient initialToken={params.token || ''} />
      </div>
    </div>
  );
}
