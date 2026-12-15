import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <span className="font-mono text-sm font-bold text-royal-600">404</span>
      <h1 className="mt-3 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">
        Page Not Found
      </h1>
      <p className="mt-3 max-w-md text-sm text-slate-600">
        The page you are looking for may have been moved, unpublished, or does
        not exist.
      </p>
      <div className="mt-7 flex gap-3">
        <Link href="/" className={buttonVariants({ variant: 'primary' })}>
          <ArrowLeft className="h-4 w-4" />
          Back to Homepage
        </Link>
        <Link href="/contact" className={buttonVariants({ variant: 'outline' })}>
          Contact Support
        </Link>
      </div>
    </div>
  );
}
