/**
 * Button (shadcn/ui pattern: cva variants + `cn`). Colour pairs are the contrast-checked ones
 * from DECISIONS.md D-06: white on pink-deep, black on blue.
 */
import { cva, type VariantProps } from 'class-variance-authority';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
  {
    variants: {
      variant: {
        // Hover darkens (never the lighter flyer pink: white on it fails WCAG AA).
        primary: 'bg-brand-pink-deep text-brand-white shadow-glow-pink hover:bg-brand-pink-deep/85',
        secondary: 'bg-brand-blue text-brand-black hover:bg-brand-blue/90',
        outline:
          'border border-brand-border bg-transparent text-brand-white hover:border-brand-pink hover:text-brand-white',
        ghost: 'bg-transparent text-brand-grey hover:bg-brand-surface-raised hover:text-brand-white',
        danger: 'border border-brand-danger/60 bg-transparent text-brand-danger hover:bg-brand-danger/10',
        whatsapp: 'bg-brand-whatsapp text-brand-black hover:bg-brand-whatsapp/90',
      },
      size: {
        sm: 'h-9 px-4 text-sm',
        md: 'h-11 px-5 text-base',
        lg: 'h-14 px-7 text-lg',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

/** A link that looks like a button (internal routes). */
export function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

type ExternalButtonLinkProps = ComponentProps<'a'> & VariantProps<typeof buttonVariants>;

/** External links (WhatsApp): new tab, no referrer or opener leaks. */
export function ExternalButtonLink({ className, variant, size, ...props }: ExternalButtonLinkProps) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
