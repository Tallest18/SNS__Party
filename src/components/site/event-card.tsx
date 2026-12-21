import Link from 'next/link';
import { Badge } from '@/components/ui/card';
import { EVENT_STATUS_LABEL } from '@/lib/events';
import { formatLagosDateTime, formatNaira, isPlaceholder } from '@/lib/utils';
import type { PublicEventSummary } from '@/types/api';
import { FlyerImage } from './flyer-image';

export function EventCard({ event }: { event: PublicEventSummary }) {
  const tone = event.status === 'ON_SALE' ? 'pink' : event.status === 'SOLD_OUT' ? 'danger' : 'neutral';
  return (
    <Link
      href={`/e/${event.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-surface transition-colors hover:border-brand-pink"
    >
      {event.flyer ? (
        <FlyerImage
          flyer={event.flyer}
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          className="rounded-none border-0"
        />
      ) : (
        <div className="flex aspect-square items-center justify-center bg-brand-surface-raised font-display text-5xl text-brand-pink">
          SNS {event.editionLabel}
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap gap-2">
          <Badge tone={tone}>{EVENT_STATUS_LABEL[event.status]}</Badge>
          {!isPlaceholder(event.theme) && event.theme ? <Badge>{event.theme}</Badge> : null}
        </div>
        <h3 className="text-xl font-bold text-brand-white group-hover:text-brand-pink-bright">
          {event.title}
        </h3>
        <p className="text-sm">
          {formatLagosDateTime(event.startsAt)}
          {event.area ? ` · ${event.area}` : ''}
        </p>
        {event.priceFromKobo !== null && event.status !== 'PAST' ? (
          <p className="mt-auto pt-2 font-semibold text-brand-pink-bright">
            From {formatNaira(event.priceFromKobo)}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
