'use client';

/** Admin home (Section 4.9 "Overview"): money, tickets, check-ins, coming parties and what needs doing. */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { BarList, ColumnChart, StatTile } from '@/components/admin/charts';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { ATTENTION, formatCount, formatNairaCompact, percent, shortDay } from '@/lib/analytics';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime, formatLagosShortDate, formatNaira } from '@/lib/utils';
import type { MoneySummary } from '@/types/api';

export const OVERVIEW_KEY = ['admin', 'analytics', 'overview'];

export function Overview() {
  const query = useQuery({
    queryKey: OVERVIEW_KEY,
    queryFn: api.admin.analytics.overview,
    refetchInterval: 60_000,
  });
  const data = query.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-brand-white">Overview</h1>
          <p className="text-sm">
            {data
              ? `Updated ${formatLagosDateTime(data.generatedAt)} (Lagos time).`
              : 'Sales, tickets and the door.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/analytics"
            className="text-sm font-semibold text-brand-blue hover:text-brand-white"
          >
            Compare editions →
          </Link>
          <Button
            variant="outline"
            size="sm"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
      </div>

      {query.isPending ? <p role="status">Loading…</p> : null}
      {query.isError ? <Alert tone="danger">{errorMessage(query.error)}</Alert> : null}

      {data ? (
        <>
          <Attention attention={data.attention} />

          <section aria-labelledby="kpi" className="flex flex-col gap-3">
            <h2 id="kpi" className="sr-only">
              Headline numbers
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile
                label="Sales today"
                value={formatNaira(data.today.grossKobo)}
                note={`${formatCount(data.today.tickets)} tickets · ${formatCount(data.today.orders)} orders`}
              />
              <StatTile
                label="Last 7 days"
                value={formatNaira(data.week.grossKobo)}
                note={`${formatCount(data.week.tickets)} tickets`}
              />
              <StatTile
                label="Last 30 days, net"
                value={formatNaira(data.month.netKobo)}
                note={`${formatNaira(data.month.grossKobo)} gross`}
              />
              <StatTile
                label="Check-in rate"
                value={data.lastCheckIn ? percent(data.lastCheckIn.checkedIn, data.lastCheckIn.tickets) : '–'}
                note={
                  data.lastCheckIn
                    ? `${data.lastCheckIn.checkedIn} of ${data.lastCheckIn.tickets} at ${data.lastCheckIn.title}`
                    : 'No party has started yet'
                }
              />
            </div>
          </section>

          <Card className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-brand-white">Sales per day, last 30 days</h2>
            <ColumnChart
              title="Gross sales per day, last 30 days"
              columns={data.salesByDay.map((day) => ({
                key: day.date,
                label: shortDay(day.date),
                value: day.grossKobo,
                detail: `${day.orders} order${day.orders === 1 ? '' : 's'} · ${day.tickets} ticket${day.tickets === 1 ? '' : 's'}`,
              }))}
              format={formatNaira}
              formatAxis={formatNairaCompact}
            />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <MoneyCard title="Money, last 30 days" money={data.month} />
            <MoneyCard title="Money, all time" money={data.allTime} />
          </div>

          <Card className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-brand-white">Coming up</h2>
            {data.upcoming.length === 0 ? (
              <p className="text-sm">
                No published party coming up.{' '}
                <Link href="/admin/events/new" className="text-brand-blue">
                  Create one
                </Link>
                .
              </p>
            ) : (
              <BarList
                label="Tickets sold for each coming party"
                rows={data.upcoming.map((event) => ({
                  key: event.id,
                  label: `${event.title} (${formatLagosShortDate(event.startsAt)})`,
                  note: `${formatNaira(event.grossKobo)} · ${event.sold} of ${event.capacity} sold${event.held ? ` · ${event.held} in checkout` : ''}${event.salesPaused ? ' · sales paused' : ''}`,
                  value: event.sold,
                  limit: event.capacity,
                  display: percent(event.sold, event.capacity),
                }))}
              />
            )}
            {data.upcoming.length > 0 ? (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {data.upcoming.map((event) => (
                  <li key={event.id}>
                    <Link
                      href={`/admin/events/${event.id}/analytics`}
                      className="text-brand-blue hover:text-brand-white"
                    >
                      {event.editionLabel ? `${event.editionLabel}: ` : ''}numbers →
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        </>
      ) : null}
    </div>
  );
}

function Attention({ attention }: { attention: Record<string, number> }) {
  const items = ATTENTION.filter((item) => (attention[item.key] ?? 0) > 0);
  if (items.length === 0) {
    return <Alert tone="success">Nothing is waiting for you. 🎉</Alert>;
  }
  return (
    <Card className="flex flex-col gap-2 border-brand-warning/50">
      <h2 className="text-lg font-semibold text-brand-white">Needs you</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className="text-brand-blue hover:text-brand-white">
              {item.label(attention[item.key] ?? 0)} →
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function MoneyCard({ title, money }: { title: string; money: MoneySummary }) {
  const rows: [string, string, string?][] = [
    [
      'Gross (what buyers paid)',
      formatNaira(money.grossKobo),
      `incl. ${formatNaira(money.buyerFeesKobo)} fees paid by buyers`,
    ],
    ['Paystack fees', `− ${formatNaira(money.paystackFeesKobo)}`],
    ['Refunds', `− ${formatNaira(money.refundsKobo)}`],
  ];
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-brand-white">{title}</h2>
      <dl className="flex flex-col gap-2 text-sm">
        {rows.map(([label, value, note]) => (
          <div key={label} className="flex items-baseline justify-between gap-3">
            <dt>
              {label}
              {note ? <span className="block text-xs">{note}</span> : null}
            </dt>
            <dd className="tabular-nums text-brand-white">{value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-brand-border pt-2">
          <dt className="font-semibold text-brand-white">Net</dt>
          <dd className="text-lg font-semibold tabular-nums text-brand-white">
            {formatNaira(money.netKobo)}
          </dd>
        </div>
      </dl>
      <p className="flex flex-wrap gap-2 text-xs">
        <Badge>{formatCount(money.tickets)} tickets sold</Badge>
        <Badge>{formatCount(money.orders)} orders</Badge>
        <Badge>{formatCount(money.compTickets)} free tickets</Badge>
      </p>
    </Card>
  );
}
