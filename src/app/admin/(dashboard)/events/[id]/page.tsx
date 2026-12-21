'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CompTickets } from '@/components/admin/comp-tickets';
import { DoorTeam } from '@/components/admin/door-team';
import { EventControls } from '@/components/admin/event-controls';
import { EventGrowth } from '@/components/admin/event-growth';
import { EventForm } from '@/components/admin/event-form';
import { FlyerUpload } from '@/components/admin/flyer-upload';
import { TierManager } from '@/components/admin/tier-manager';
import { Alert, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime, formatNaira } from '@/lib/utils';

export default function AdminEventPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const event = useQuery({ queryKey: ['admin', 'event', id], queryFn: () => api.admin.events.get(id) });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'event', id] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] }),
    ]);

  if (event.isPending) return <p role="status">Loading…</p>;
  if (event.isError) return <Alert tone="danger">{errorMessage(event.error)}</Alert>;

  const data = event.data;
  const editable = data.status !== 'PAST' && data.status !== 'CANCELLED';

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/admin/events" className="text-sm text-brand-blue hover:underline">
          ← All events
        </Link>
        <h1 className="mt-2 font-display text-4xl text-brand-white">{data.title}</h1>
        <p>{formatLagosDateTime(data.startsAt)}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-sm">Tickets sold</p>
          <p className="text-2xl font-bold text-brand-white">
            {data.stats.ticketsSold} / {data.stats.ticketCapacity}
          </p>
        </Card>
        <Card>
          <p className="text-sm">Paid orders</p>
          <p className="text-2xl font-bold text-brand-white">{data.stats.paidOrders}</p>
          <Link href={`/admin/orders?eventId=${data.id}`} className="text-sm text-brand-blue hover:underline">
            View orders →
          </Link>
        </Card>
        <Card>
          <p className="text-sm">Gross sales</p>
          <p className="text-2xl font-bold text-brand-pink-bright">{formatNaira(data.stats.grossKobo)}</p>
          <Link
            href={`/admin/events/${data.id}/analytics`}
            className="text-sm text-brand-blue hover:underline"
          >
            All the numbers →
          </Link>
        </Card>
        <Card>
          <p className="text-sm">Checked in at the door</p>
          <p className="text-2xl font-bold text-brand-white">
            {data.stats.checkedIn} / {data.stats.ticketsSold}
          </p>
          <span className="flex flex-wrap gap-x-3">
            <Link href="/scan" className="text-sm text-brand-blue hover:underline">
              Open the scanner →
            </Link>
            <Link
              href={`/admin/events/${data.id}/guest-list`}
              className="text-sm text-brand-blue hover:underline"
            >
              Guest list →
            </Link>
          </span>
        </Card>
      </div>

      <EventControls event={data} onChanged={refresh} />
      <TierManager eventId={data.id} tiers={data.tiers} editable={editable} onChanged={refresh} />
      {editable ? <CompTickets event={data} onIssued={() => void refresh()} /> : null}
      <DoorTeam eventId={data.id} editable={data.status !== 'CANCELLED'} />
      <EventGrowth event={data} />
      <FlyerUpload event={data} onChanged={refresh} />

      <section aria-labelledby="details-heading" className="flex flex-col gap-4">
        <h2 id="details-heading" className="text-2xl font-bold text-brand-white">
          Details
        </h2>
        {/* key: reset the form when the saved event changes */}
        <EventForm key={data.updatedAt} event={data} onSaved={() => void refresh()} />
      </section>
    </div>
  );
}
