/** One ticket: QR (while it can still get someone in), party details, venue and door rules. */
import type { ReactNode } from 'react';
import { Badge, Card } from '@/components/ui/card';
import { formatLagosClock, formatLagosDate, formatLagosDateTime } from '@/lib/utils';
import type { TicketStatus, TicketView } from '@/types/api';
import { TicketQr } from './ticket-qr';

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  VALID: 'Valid',
  CHECKED_IN: 'Used',
  VOID: 'Cancelled',
  REFUNDED: 'Refunded',
};

export function TicketCard({
  ticket,
  qrToken,
  qrNote,
  actions,
}: {
  ticket: TicketView;
  /** Overrides ticket.qrToken (e.g. the rotating QR on My tickets). */
  qrToken?: string | null;
  qrNote?: ReactNode;
  actions?: ReactNode;
}) {
  const token = qrToken === undefined ? ticket.qrToken : qrToken;
  const { event, venue } = ticket;
  return (
    <Card className="flex flex-col gap-5 sm:flex-row">
      <div className="flex flex-col items-center gap-2 sm:w-64 sm:shrink-0">
        {token && ticket.status === 'VALID' ? (
          <>
            <TicketQr token={token} label={`QR code for ${ticket.holderName}'s ${ticket.tier.name} ticket`} />
            {qrNote ? <p className="text-center text-xs text-brand-grey">{qrNote}</p> : null}
          </>
        ) : (
          <div className="flex aspect-square w-full max-w-72 items-center justify-center rounded-2xl border border-dashed border-brand-border p-4 text-center">
            {ticket.status === 'CHECKED_IN'
              ? 'This ticket has been used.'
              : ticket.status === 'VALID'
                ? 'Open My tickets to show the QR.'
                : 'This ticket no longer works.'}
          </div>
        )}
        <p className="font-mono text-lg tracking-widest text-brand-white">{ticket.code}</p>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Badge
            tone={
              ticket.status === 'VALID' ? 'success' : ticket.status === 'CHECKED_IN' ? 'neutral' : 'danger'
            }
          >
            {TICKET_STATUS_LABEL[ticket.status]}
          </Badge>
          <Badge tone="pink">{ticket.tier.name}</Badge>
          {ticket.isComp ? <Badge>Guest list</Badge> : null}
        </div>
        <div>
          <h2 className="font-display text-3xl leading-tight text-brand-white">{event.title}</h2>
          <p className="mt-1 font-semibold text-brand-white">
            {formatLagosDate(event.startsAt)} · {formatLagosClock(event.startsAt)}
            {event.doorsOpenAt ? ` (doors ${formatLagosClock(event.doorsOpenAt)})` : ''}
          </p>
          <p className="mt-1">For: {ticket.holderName}</p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest">Where</h3>
          {venue.revealed && venue.address ? (
            <>
              <p className="text-brand-white">{venue.name}</p>
              <p>{venue.address}</p>
              {venue.mapUrl ? (
                <a
                  href={venue.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-blue hover:underline"
                >
                  Open in Maps
                </a>
              ) : null}
            </>
          ) : (
            <>
              <p className="text-brand-white">
                {venue.area ?? 'Lagos'}
                {venue.area ? `, ${venue.city}` : ''}
              </p>
              {venue.revealNote ? <p className="text-sm">{venue.revealNote}</p> : null}
            </>
          )}
        </div>

        {event.dressCode ? (
          <p>
            <span className="font-semibold text-brand-white">Dress code:</span> {event.dressCode}
          </p>
        ) : null}

        <ul className="list-inside list-disc text-sm">
          {event.minAge > 0 ? (
            <li>{event.minAge}+ only. Bring your ID: the name must match the ticket.</li>
          ) : null}
          <li>This QR is just for you. Don&apos;t post or share it: the first scan wins.</li>
          {ticket.status === 'VALID' && !event.past ? (
            <li>
              Can&apos;t make it? Transfer it from My tickets before{' '}
              {formatLagosDateTime(ticket.transferableUntil)}.
            </li>
          ) : null}
        </ul>

        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </Card>
  );
}
