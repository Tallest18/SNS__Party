import { cn } from '@/lib/utils';

/** "★★★★☆" for people, "4 out of 5 stars" for screen readers. */
export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${rating} out of 5 stars`}
      className={cn('text-brand-pink-bright', className)}
    >
      <span aria-hidden="true">
        {'★'.repeat(rating)}
        {'☆'.repeat(5 - rating)}
      </span>
    </span>
  );
}
