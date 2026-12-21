'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { STATUS_LABEL, STATUS_TONE } from '@/components/admin/event-status';
import { ButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime, formatNaira } from '@/lib/utils';
import type { AdminEvent } from '@/types/api';

export default function AdminEventsPage() {
  const events = useQuery({ queryKey: ['admin', 'events'], queryFn: api.admin.events.list });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl text-brand-white">Events</h1>
        <ButtonLink href="/admin/events/new">New event</ButtonLink>
      </div>
      {events.isPending ? <p role="status">Loading events…</p> : null}
      {events.isError ? <Alert tone="danger">{errorMessage(events.error)}</Alert> : null}
      {events.data?.length === 0 ? <p>No events yet. Create the first one.</p> : null}
      <ul className="flex flex-col gap-3">
        {events.data?.map((event) => (
          <li key={event.id}>
            <EventRow event={event} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function EventRow({ event }: { event: AdminEvent }) {
  const { ticketsSold, ticketCapacity, grossKobo } = event.stats;
  return (
    <Link href={`/admin/events/${event.id}`} className="block">
      <Card className="flex flex-wrap items-center justify-between gap-4 hover:border-brand-pink">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[event.status]}>{STATUS_LABEL[event.status]}</Badge>
            {event.salesPaused ? <Badge tone="warning">Sales paused</Badge> : null}
          </div>
          <h2 className="mt-2 text-lg font-bold text-brand-white">{event.title}</h2>
          <p className="text-sm">{formatLagosDateTime(event.startsAt)}</p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div>
            <dt>Sold</dt>
            <dd className="text-lg font-bold text-brand-white">
              {ticketsSold}/{ticketCapacity}
            </dd>
          </div>
          <div>
            <dt>Gross</dt>
            <dd className="text-lg font-bold text-brand-pink-bright">{formatNaira(grossKobo)}</dd>
          </div>
        </dl>
      </Card>
    </Link>
  );
}
