import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide',
  {
    variants: {
      variant: {
        royal: 'bg-royal-50 text-royal-700 border border-royal-200',
        navy: 'bg-navy-900 text-white',
        gold: 'bg-amber-50 text-amber-800 border border-amber-200',
        green: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
        red: 'bg-red-50 text-red-700 border border-red-200',
        slate: 'bg-slate-100 text-slate-700 border border-slate-200',
      },
    },
    defaultVariants: {
      variant: 'royal',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
