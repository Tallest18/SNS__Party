import Image from 'next/image';
import { flyerSize } from '@/lib/events';
import { cn } from '@/lib/utils';
import type { Flyer } from '@/types/api';

/**
 * Event flyers are shown at their OWN aspect ratio (square 1:1, portrait 4:5, the Christmas flyer
 * is 904×1080) and never cropped.
 */
export function FlyerImage({
  flyer,
  sizes,
  priority = false,
  className,
}: {
  flyer: Flyer;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const { width, height } = flyerSize(flyer);
  return (
    <Image
      src={flyer.url}
      alt={flyer.alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      className={cn(
        'h-auto w-full rounded-2xl border border-brand-border bg-brand-surface object-contain',
        className,
      )}
    />
  );
}
