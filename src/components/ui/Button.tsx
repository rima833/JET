import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary:
          'bg-royal-600 text-white shadow-sm hover:bg-royal-700 active:scale-[0.99]',
        navy: 'bg-navy-900 text-white shadow-sm hover:bg-navy-800 active:scale-[0.99]',
        gold: 'bg-gold-500 text-navy-950 font-semibold shadow-sm hover:bg-gold-400 active:scale-[0.99]',
        outline:
          'border border-slate-300 bg-white text-slate-800 hover:border-royal-600 hover:text-royal-600',
        outlineLight:
          'border border-white/25 bg-white/5 text-white backdrop-blur-sm hover:bg-white/15',
        ghost: 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
        danger: 'bg-red-600 text-white hover:bg-red-700',
      },
      size: {
        sm: 'h-9 px-3.5 text-sm',
        md: 'h-11 px-5 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
