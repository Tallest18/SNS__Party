/**
 * Event display helpers shared by the public pages: labels, the interim WhatsApp ticket request,
 * flyer sizing and schema.org JSON-LD.
 */
import type {
  PublicEventDetail,
  PublicEventStatus,
  PublicEventSummary,
  PublicTier,
  PublicTierState,
} from '@/types/api';
import { formatLagosClock, formatLagosShortDate, formatNaira } from './utils';

export const EVENT_STATUS_LABEL: Record<PublicEventStatus, string> = {
  ON_SALE: 'Tickets on sale',
  COMING_SOON: 'Coming soon',
  SOLD_OUT: 'Sold out',
  PAST: 'Past edition',
  CANCELLED: 'Cancelled',
};

export const TIER_STATE_LABEL: Record<PublicTierState, string> = {
  ON_SALE: 'On sale',
  NOT_STARTED: 'Not on sale yet',
  ENDED: 'Sales ended',
  SOLD_OUT: 'Sold out',
  PAUSED: 'Sales paused',
};

/** Tiers a guest can ask for right now. */
export function isBuyable(tier: Pick<PublicTier, 'state'>): boolean {
  return tier.state === 'ON_SALE';
}

/** Largest quantity a guest may pick: the tier limit, and never more than what is left. */
export function maxQuantity(tier: Pick<PublicTier, 'maxPerOrder' | 'remaining'>): number {
  return Math.max(1, Math.min(tier.maxPerOrder, tier.remaining ?? tier.maxPerOrder));
}

/**
 * Pre-filled WhatsApp message for buying tickets while online checkout (Phase 3) is not live yet.
 * Plain text only: WhatsApp shows it in the guest's own message box before they send it.
 */
export function ticketRequestMessage(
  event: Pick<PublicEventSummary, 'title' | 'startsAt'>,
  tier: Pick<PublicTier, 'name' | 'priceKobo'>,
  quantity: number,
): string {
  const total = formatNaira(tier.priceKobo * quantity);
  return [
    `Hi SNS! I'd like ${quantity} × ${tier.name} ticket${quantity === 1 ? '' : 's'} for ${event.title}`,
    `(${formatLagosShortDate(event.startsAt)}, ${formatLagosClock(event.startsAt)}).`,
    `Total: ${total}.`,
    '',
    'My name is: ',
  ].join('\n');
}

/** "Come to SNS ... with me" message for the share buttons. */
export function shareMessage(event: Pick<PublicEventSummary, 'title' | 'startsAt'>, url: string): string {
  return `${event.title}: ${formatLagosShortDate(event.startsAt)}, ${formatLagosClock(event.startsAt)}. Get your ticket 👉 ${url}`;
}

/** Width/height for <Image>. Unknown sizes fall back to square; the image is never cropped. */
export function flyerSize(flyer: { width: number | null; height: number | null }): {
  width: number;
  height: number;
} {
  return flyer.width && flyer.height
    ? { width: flyer.width, height: flyer.height }
    : { width: 1080, height: 1080 };
}

const SCHEMA_STATUS: Record<PublicEventStatus, string> = {
  ON_SALE: 'https://schema.org/EventScheduled',
  COMING_SOON: 'https://schema.org/EventScheduled',
  SOLD_OUT: 'https://schema.org/EventScheduled',
  PAST: 'https://schema.org/EventScheduled',
  CANCELLED: 'https://schema.org/EventCancelled',
};

/** schema.org Event for search engines. Only public data (the exact address stays hidden). */
export function eventJsonLd(event: PublicEventDetail, pageUrl: string, siteUrl: string) {
  const absolute = (path: string) => new URL(path, siteUrl).toString();
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.tagline ?? event.description ?? undefined,
    startDate: event.startsAt,
    ...(event.endsAt ? { endDate: event.endsAt } : {}),
    eventStatus: SCHEMA_STATUS[event.status],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: pageUrl,
    ...(event.flyer ? { image: [absolute(event.flyer.url)] } : {}),
    location: {
      '@type': 'Place',
      name: event.venue?.revealed && event.venue.name ? event.venue.name : `${event.area ?? 'Lagos'}, Lagos`,
      address: {
        '@type': 'PostalAddress',
        ...(event.venue?.revealed && event.venue.address ? { streetAddress: event.venue.address } : {}),
        addressLocality: event.area ?? event.city ?? 'Lagos',
        addressRegion: 'Lagos',
        addressCountry: 'NG',
      },
    },
    organizer: { '@type': 'Organization', name: 'SNS (Sugar & Secrets)', url: siteUrl },
    offers: event.tiers.map((tier) => ({
      '@type': 'Offer',
      name: tier.name,
      price: (tier.priceKobo / 100).toFixed(2),
      priceCurrency: 'NGN',
      availability:
        tier.state === 'SOLD_OUT'
          ? 'https://schema.org/SoldOut'
          : tier.state === 'ON_SALE'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/PreOrder',
      url: pageUrl,
    })),
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so it can't close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
