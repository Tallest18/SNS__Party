/**
 * A guest's share card: /share-card/<ticketId>/<story|square>?k=<share key>[&name=1]
 *
 * The share key (from the ticket page or My tickets) opens ONLY this card's data, never the ticket
 * or its QR, so posting or forwarding the image link can't get anyone through the door. The card's
 * QR and link are the guest's own invite link (`?ref=CODE`), which never changes a price.
 */
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { ApiError, api } from '@/lib/api';
import { flyerDataUri, qrDataUri, wordmarkDataUri } from '@/lib/card-assets';
import { ShareCardArt } from '@/lib/card-art';
import {
  CARD_SIZES,
  SHARE_KEY_PATTERN,
  cardDateLine,
  displayLink,
  isCardSize,
  isTicketId,
} from '@/lib/share-card';

const notFound = () =>
  new Response('Share card not found', {
    status: 404,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });

export async function GET(request: NextRequest, context: RouteContext<'/share-card/[ticketId]/[size]'>) {
  const { ticketId, size } = await context.params;
  const key = request.nextUrl.searchParams.get('k') ?? '';
  if (!isTicketId(ticketId) || !isCardSize(size) || !SHARE_KEY_PATTERN.test(key)) return notFound();

  let card;
  try {
    card = await api.shareCard(ticketId, key);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return notFound();
    return new Response('The share card is not available right now. Please try again.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' },
    });
  }

  const showName = request.nextUrl.searchParams.get('name') === '1';
  const [flyer, wordmark, qr] = await Promise.all([
    flyerDataUri(card.event.flyer?.url, CARD_SIZES[size].width),
    wordmarkDataUri(),
    qrDataUri(card.link),
  ]);

  return new ImageResponse(
    <ShareCardArt
      size={size}
      flyer={flyer}
      wordmark={wordmark}
      headline={card.headline}
      firstName={showName ? card.firstName : null}
      dateLine={cardDateLine(card.event.startsAt)}
      qr={qr}
      link={displayLink(card.link)}
    />,
    {
      ...CARD_SIZES[size],
      headers: {
        // The URL holds the share key: keep it out of shared caches and search engines.
        'Cache-Control': 'private, max-age=600',
        'X-Robots-Tag': 'noindex',
        'Referrer-Policy': 'no-referrer',
      },
    },
  );
}
