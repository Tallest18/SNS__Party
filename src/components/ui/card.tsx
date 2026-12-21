import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('rounded-2xl border border-brand-border bg-brand-surface p-5', className)}
      {...props}
    />
  );
}

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider',
  {
    variants: {
      tone: {
        pink: 'bg-brand-pink-deep text-brand-white',
        blue: 'bg-brand-blue text-brand-black',
        neutral: 'border border-brand-border text-brand-grey',
        success: 'bg-brand-success/15 text-brand-success',
        warning: 'bg-brand-warning/15 text-brand-warning',
        danger: 'bg-brand-danger/15 text-brand-danger',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

const alertVariants = cva('rounded-xl border px-4 py-3 text-sm', {
  variants: {
    tone: {
      info: 'border-brand-blue/50 bg-brand-blue/10 text-brand-white',
      success: 'border-brand-success/50 bg-brand-success/10 text-brand-white',
      warning: 'border-brand-warning/50 bg-brand-warning/10 text-brand-white',
      danger: 'border-brand-danger/50 bg-brand-danger/10 text-brand-white',
    },
  },
  defaultVariants: { tone: 'info' },
});

export function Alert({
  className,
  tone,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    />
  );
}
