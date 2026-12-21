'use client';

/**
 * Where Paystack sends the buyer back. This page only READS the order status: an order becomes
 * paid only when the API has a signed webhook that Paystack's verify API confirms.
 */
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ShareCardPanel } from '@/components/tickets/share-card-panel';
import { ButtonLink, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { api, ApiError } from '@/lib/api';
import { ORDER_REFERENCE_PATTERN, orderStatusCopy, pollDelayMs, recallOrderKey } from '@/lib/checkout';
import { whatsappLink } from '@/lib/phone';
import { formatLagosClock, formatLagosDate } from '@/lib/utils';
import type { PublicOrderStatus } from '@/types/api';

export function OrderReturn({ whatsappNumber }: { whatsappNumber: string | null }) {
  const params = useSearchParams();
  const reference = (params.get('reference') ?? params.get('trxref') ?? '').toUpperCase();
  const valid = ORDER_REFERENCE_PATTERN.test(reference);
  const [order, setOrder] = useState<PublicOrderStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(
    valid ? null : "We couldn't find that order reference.",
  );
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (!valid) return;
    const key = recallOrderKey(window.sessionStorage, reference);
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const poll = async () => {
      try {
        const next = await api.checkout.orderStatus(reference, key);
        if (stopped) return;
        setOrder(next);
        setProblem(null);
        if (next.status !== 'PENDING') return; // final answer
      } catch (error) {
        if (stopped) return;
        if (error instanceof ApiError && error.status === 404) {
          setProblem("We couldn't find that order reference.");
          return;
        }
        // Network blip: keep trying.
      }
      const delay = pollDelayMs(attempt++);
      if (delay === null) {
        setGaveUp(true);
        return;
      }
      timer = setTimeout(poll, delay);
    };
    void poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [reference, valid]);

  const help = whatsappNumber
    ? whatsappLink(whatsappNumber, `Hi SNS! I need help with order ${valid ? reference : ''}`)
    : null;

  if (problem) {
    return (
      <Card className="flex flex-col gap-4">
        <Alert tone="danger">{problem}</Alert>
        {help ? (
          <ExternalButtonLink variant="whatsapp" href={help}>
            Message SNS on WhatsApp
          </ExternalButtonLink>
        ) : null}
      </Card>
    );
  }

  if (!order) {
    return (
      <Card role="status" className="text-center">
        Checking your order…
      </Card>
    );
  }

  const copy = orderStatusCopy(order.status);
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-3">
        <h1 className="font-display text-4xl text-brand-white">{copy.title}</h1>
        <p>{copy.body}</p>
        <p className="text-sm">
          {order.event.title} · {formatLagosDate(order.event.startsAt)},{' '}
          {formatLagosClock(order.event.startsAt)}
          <br />
          Order reference: <span className="font-mono text-brand-white">{order.reference}</span>
        </p>
        {order.status === 'PENDING' && gaveUp ? (
          <Alert tone="warning">
            This is taking longer than usual. If you paid, your tickets will still arrive on WhatsApp once
            Paystack confirms. Please don&apos;t pay twice.
          </Alert>
        ) : null}
      </Card>

      {order.status === 'PAID' ? (
        order.tickets ? (
          <section aria-labelledby="your-tickets">
            <h2 id="your-tickets" className="text-2xl font-bold text-brand-white">
              Your tickets
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {order.tickets.map((ticket) => (
                <li key={ticket.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="font-semibold text-brand-white">
                        {ticket.holderName} · {ticket.tierName}
                      </p>
                      <p className="font-mono text-sm">{ticket.code}</p>
                    </div>
                    <ButtonLink
                      href={`/t/${ticket.id}?k=${encodeURIComponent(ticket.viewKey)}`}
                      variant="secondary"
                      size="sm"
                    >
                      Open ticket
                    </ButtonLink>
                  </Card>
                </li>
              ))}
            </ul>
            {order.tickets[0] ? (
              // The buyer keeps the first ticket: their card carries their own invite link.
              <ShareCardPanel
                className="mt-6"
                ticketId={order.tickets[0].id}
                shareKey={order.tickets[0].shareKey}
                eventSlug={order.event.slug}
              />
            ) : null}
          </section>
        ) : (
          <p>
            Your {order.ticketCount} ticket{order.ticketCount === 1 ? ' is' : 's are'} on WhatsApp. You can
            also see them any time in{' '}
            <a href="/account/tickets" className="text-brand-blue hover:underline">
              My tickets
            </a>
            .
          </p>
        )
      ) : null}

      <div className="flex flex-wrap gap-3">
        {order.status === 'EXPIRED' || order.status === 'CANCELLED' ? (
          <ButtonLink href={`/e/${order.event.slug}/checkout`}>Try again</ButtonLink>
        ) : null}
        <ButtonLink href="/account/tickets" variant="outline">
          My tickets
        </ButtonLink>
        {help && order.status !== 'PAID' ? (
          <ExternalButtonLink variant="whatsapp" href={help}>
            WhatsApp SNS
          </ExternalButtonLink>
        ) : null}
      </div>
    </div>
  );
}
