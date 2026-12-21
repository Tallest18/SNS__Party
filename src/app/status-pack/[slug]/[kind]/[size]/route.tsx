/**
 * The host's promo status pack (spec §4.4): /status-pack/<slug>/<flyer|countdown|almost-gone>/<story|square>
 * Countdown cards take an optional `?days=` (0–60); otherwise the real days to the party are used.
 *
 * Only public event data goes on these cards (title, date, flyer, the public event link), so the
 * route needs no login: it can't show anything the event page doesn't.
 */
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { ApiError, api } from '@/lib/api';
import { flyerDataUri, wordmarkDataUri } from '@/lib/card-assets';
import { StatusPackArt } from '@/lib/card-art';
import {
  CARD_SIZES,
  cardDateLine,
  countdownLabel,
  daysUntil,
  displayLink,
  isCardSize,
  isEventSlug,
  isStatusPackKind,
  parseDaysParam,
} from '@/lib/share-card';
import { siteUrl } from '@/lib/site';
import type { PublicEventDetail } from '@/types/api';

const notFound = (text = 'Card not found') =>
  new Response(text, { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

export async function GET(request: NextRequest, context: RouteContext<'/status-pack/[slug]/[kind]/[size]'>) {
  const { slug, kind, size } = await context.params;
  if (!isEventSlug(slug) || !isStatusPackKind(kind) || !isCardSize(size)) return notFound();

  let event: PublicEventDetail;
  try {
    event = await api.public.event(slug);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return notFound();
    return new Response('The card is not available right now. Please try again.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' },
    });
  }
  if (event.status === 'CANCELLED' || event.status === 'PAST') return notFound('This party is over');

  let callout: string | null = null;
  if (kind === 'countdown') {
    callout = countdownLabel(
      parseDaysParam(request.nextUrl.searchParams.get('days')) ?? daysUntil(event.startsAt),
    );
    if (!callout) return notFound('This party has started');
  } else if (kind === 'almost-gone') {
    callout = 'Tickets almost gone';
  }

  const [flyer, wordmark] = await Promise.all([
    flyerDataUri(event.flyer?.url, CARD_SIZES[size].width),
    wordmarkDataUri(),
  ]);

  return new ImageResponse(
    <StatusPackArt
      size={size}
      flyer={flyer}
      wordmark={wordmark}
      title={event.title}
      dateLine={cardDateLine(event.startsAt)}
      callout={callout}
      link={displayLink(new URL(`/e/${event.slug}`, siteUrl).toString())}
    />,
    {
      ...CARD_SIZES[size],
      headers: { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' },
    },
  );
}
