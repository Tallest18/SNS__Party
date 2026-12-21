'use client';

/**
 * Ticket tiers with live availability (polled every 15 s). "Get tickets" goes to online checkout
 * (Paystack) when it's set up; otherwise it opens a WhatsApp chat with the host and a pre-filled
 * request (DECISIONS.md D-37). Not on sale yet, or sold out: the "Notify me" waitlist form.
 */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { ButtonLink, ExternalButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { WaitlistForm } from '@/components/site/waitlist-form';
import { api } from '@/lib/api';
import { TIER_STATE_LABEL, isBuyable, maxQuantity, ticketRequestMessage } from '@/lib/events';
import { formatPhoneInternational, whatsappLink } from '@/lib/phone';
import { formatLagosDateTime, formatNaira } from '@/lib/utils';
import type { EventAvailability, PublicEventDetail, PublicTier } from '@/types/api';

export function TicketTiers({
  event,
  whatsappNumber,
  checkoutEnabled = false,
}: {
  event: PublicEventDetail;
  whatsappNumber: string | null;
  checkoutEnabled?: boolean;
}) {
  const { data: live } = useQuery({
    queryKey: ['availability', event.slug],
    queryFn: () => api.public.availability(event.slug),
    initialData: (): EventAvailability => ({
      status: event.status,
      salesPaused: event.salesPaused,
      tiers: event.tiers.map(({ id, state, lowStock, remaining }) => ({ id, state, lowStock, remaining })),
    }),
    refetchInterval: event.status === 'ON_SALE' || event.status === 'COMING_SOON' ? 15_000 : false,
  });

  const tiers: PublicTier[] = event.tiers.map((tier) => {
    const update = live.tiers.find((t) => t.id === tier.id);
    return update
      ? { ...tier, state: update.state, lowStock: update.lowStock, remaining: update.remaining }
      : tier;
  });

  const waitlist =
    event.waitlistEnabled &&
    (tiers.length === 0 || live.status === 'COMING_SOON' || live.status === 'SOLD_OUT') ? (
      <WaitlistForm eventSlug={event.slug} soldOut={live.status === 'SOLD_OUT'} tiers={event.tiers} />
    ) : null;

  // Private tiers (guest lists, partners) are never listed: an access code opens them at checkout.
  const accessCodeLink = checkoutEnabled ? (
    <p className="text-sm">
      <Link href={`/e/${event.slug}/checkout?access=1`} className="text-brand-blue hover:underline">
        Got an access code from SNS? Unlock private tickets →
      </Link>
    </p>
  ) : null;

  if (tiers.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-brand-grey">Ticket prices will be announced soon.</p>
        {waitlist}
        {accessCodeLink}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {live.status === 'SOLD_OUT' ? waitlist : null}
      {live.salesPaused ? (
        <p
          role="status"
          className="rounded-xl border border-brand-warning/50 bg-brand-warning/10 px-4 py-3 text-brand-white"
        >
          Ticket sales are paused for a moment. Please check back shortly.
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {tiers.map((tier) => (
          <li key={tier.id}>
            <TierCard
              event={event}
              tier={tier}
              whatsappNumber={whatsappNumber}
              checkoutEnabled={checkoutEnabled}
            />
          </li>
        ))}
      </ul>
      {live.status === 'SOLD_OUT' ? null : waitlist}
      {checkoutEnabled ? (
        <p className="text-sm">
          Pay securely by card, bank transfer or USSD. Your QR ticket arrives on WhatsApp in seconds, and each
          friend can get their own.
        </p>
      ) : whatsappNumber ? (
        <p className="text-sm">
          Online card checkout is coming soon. For now, tapping{' '}
          <strong className="text-brand-white">Get tickets</strong> opens a WhatsApp chat with SNS on{' '}
          <strong className="whitespace-nowrap text-brand-white">
            {formatPhoneInternational(whatsappNumber)}
          </strong>
          . We reply to confirm your tickets. Only trust this number.
        </p>
      ) : null}
      {accessCodeLink}
    </div>
  );
}

function TierCard({
  event,
  tier,
  whatsappNumber,
  checkoutEnabled,
}: {
  event: PublicEventDetail;
  tier: PublicTier;
  whatsappNumber: string | null;
  checkoutEnabled: boolean;
}) {
  const [quantity, setQuantity] = useState(tier.minPerOrder);
  const buyable = isBuyable(tier);
  const max = maxQuantity(tier);
  const qty = Math.min(Math.max(quantity, tier.minPerOrder), max);

  return (
    <article
      className={`rounded-2xl border bg-brand-surface p-5 ${buyable ? 'border-brand-border' : 'border-brand-border/60 opacity-80'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-brand-white">{tier.name}</h3>
          {tier.seatsPerUnit > 1 ? <p className="text-sm">Seats {tier.seatsPerUnit} people</p> : null}
          {tier.bundle ? (
            <p className="text-sm">
              Buy {tier.bundle.buy}, pay for {tier.bundle.payFor}
            </p>
          ) : null}
        </div>
        <p className="text-2xl font-extrabold text-brand-pink-bright">{formatNaira(tier.priceKobo)}</p>
      </div>
      {tier.description ? <p className="mt-2">{tier.description}</p> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {tier.state !== 'ON_SALE' ? (
          <Badge tone={tier.state === 'SOLD_OUT' ? 'danger' : 'neutral'}>
            {TIER_STATE_LABEL[tier.state]}
          </Badge>
        ) : null}
        {tier.lowStock && tier.remaining !== undefined && tier.state === 'ON_SALE' ? (
          <Badge tone="warning">Only {tier.remaining} left!</Badge>
        ) : null}
        {tier.state === 'NOT_STARTED' && tier.salesStartAt ? (
          <span className="text-sm">On sale {formatLagosDateTime(tier.salesStartAt)}</span>
        ) : null}
      </div>
      {tier.state === 'NOT_STARTED' && tier.earlyAccess ? (
        <p className="mt-2 text-sm">
          <strong className="text-brand-pink-bright">{tier.earlyAccess.tierName}</strong> members can buy from{' '}
          {formatLagosDateTime(tier.earlyAccess.opensAt)}.{' '}
          {checkoutEnabled ? (
            <Link
              href={`/e/${event.slug}/checkout?tier=${encodeURIComponent(tier.id)}`}
              className="text-brand-blue hover:underline"
            >
              Member? Buy here
            </Link>
          ) : null}
        </p>
      ) : null}

      {buyable ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div
            className="flex items-center rounded-full border border-brand-border"
            role="group"
            aria-label={`${tier.name} quantity`}
          >
            <button
              type="button"
              className="size-11 rounded-full text-xl text-brand-white disabled:opacity-40"
              onClick={() => setQuantity(qty - 1)}
              disabled={qty <= tier.minPerOrder}
              aria-label="One less"
            >
              −
            </button>
            <output
              className="w-8 text-center text-lg font-bold text-brand-white tabular-nums"
              aria-live="polite"
            >
              {qty}
            </output>
            <button
              type="button"
              className="size-11 rounded-full text-xl text-brand-white disabled:opacity-40"
              onClick={() => setQuantity(qty + 1)}
              disabled={qty >= max}
              aria-label="One more"
            >
              +
            </button>
          </div>
          {checkoutEnabled ? (
            <ButtonLink
              href={`/e/${event.slug}/checkout?tier=${encodeURIComponent(tier.id)}&qty=${qty}`}
              className="flex-1 sm:flex-none"
            >
              Get tickets · {formatNaira(tier.priceKobo * qty)}
            </ButtonLink>
          ) : whatsappNumber ? (
            <ExternalButtonLink
              variant="whatsapp"
              href={whatsappLink(whatsappNumber, ticketRequestMessage(event, tier, qty))}
              className="flex-1 sm:flex-none"
            >
              Get tickets · {formatNaira(tier.priceKobo * qty)}
            </ExternalButtonLink>
          ) : (
            <span className="text-sm">Ticket sales open soon.</span>
          )}
        </div>
      ) : null}
    </article>
  );
}
