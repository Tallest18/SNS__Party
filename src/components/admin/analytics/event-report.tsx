'use client';

/**
 * One party's numbers (Section 4.9 "Per-event analytics"): sales over time, by ticket type, promo
 * codes, referrers, where buyers came from (WhatsApp on its own line), the funnel, and returning guests.
 */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { BarList, ColumnChart, DataTable, SplitBar, StatTile } from '@/components/admin/charts';
import { MoneyCard } from '@/components/admin/analytics/overview';
import { Alert, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatCount, formatNairaCompact, percent, shortDay } from '@/lib/analytics';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDate, formatNaira } from '@/lib/utils';

export function EventReport({ eventId }: { eventId: string }) {
  const query = useQuery({
    queryKey: ['admin', 'analytics', 'event', eventId],
    queryFn: () => api.admin.analytics.event(eventId),
  });
  const report = query.data;

  if (query.isPending) return <p role="status">Loading…</p>;
  if (query.isError || !report) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;

  const { money, funnel } = report;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm">
            <Link
              href={`/admin/events/${report.event.id}`}
              className="text-brand-blue hover:text-brand-white"
            >
              ← {report.event.title}
            </Link>
          </p>
          <h1 className="font-display text-4xl text-brand-white">Numbers</h1>
          <p className="text-sm">
            {report.event.editionLabel ? `${report.event.editionLabel} · ` : ''}
            {formatLagosDate(report.event.startsAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
          <Link
            href={`/admin/events/${report.event.id}/guest-list`}
            className="text-brand-blue hover:text-brand-white"
          >
            Guest list →
          </Link>
          <Link
            href={`/admin/analytics?series=${report.event.series.id}`}
            className="text-brand-blue hover:text-brand-white"
          >
            Compare editions →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Gross sales"
          value={formatNaira(money.grossKobo)}
          note={`${formatCount(money.orders)} orders`}
        />
        <StatTile label="Net" value={formatNaira(money.netKobo)} note="after Paystack fees and refunds" />
        <StatTile
          label="Tickets sold"
          value={`${formatCount(money.tickets)} / ${formatCount(report.capacity.total)}`}
          note={`${percent(report.capacity.sold, report.capacity.total)} of capacity · ${money.compTickets} free`}
        />
        <StatTile
          label="Checked in"
          value={percent(report.checkIn.checkedIn, report.checkIn.tickets)}
          note={`${report.checkIn.checkedIn} of ${report.checkIn.tickets} tickets`}
        />
      </div>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-brand-white">Sales over time</h2>
        <ColumnChart
          title={`Gross sales per day for ${report.event.title}`}
          columns={report.salesByDay.map((day) => ({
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
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-brand-white">By ticket type</h2>
          <BarList
            label="Tickets sold for each ticket type, against its capacity"
            rows={report.tiers.map((tier) => ({
              key: tier.id,
              label: tier.name,
              note: `${formatNaira(tier.grossKobo)} · ${tier.tickets + tier.compTickets} of ${tier.capacity}${tier.compTickets ? ` (${tier.compTickets} free)` : ''}${tier.isActive ? '' : ' · hidden'}`,
              value: tier.tickets + tier.compTickets,
              limit: tier.capacity,
              display: percent(tier.tickets + tier.compTickets, tier.capacity),
            }))}
          />
        </Card>
        <MoneyCard title="Money" money={money} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-semibold text-brand-white">Funnel</h2>
            <p className="text-xs">Visits are browser sessions, not people. Some browsers aren’t counted.</p>
          </div>
          <BarList
            label="Visits, checkouts started and paid orders"
            rows={[
              {
                key: 'v',
                label: 'Visited the party page',
                value: funnel.visits,
                display: formatCount(funnel.visits),
              },
              {
                key: 'c',
                label: 'Started checkout',
                note: `${percent(funnel.checkouts, funnel.visits)} of visits`,
                value: funnel.checkouts,
                display: formatCount(funnel.checkouts),
              },
              {
                key: 'p',
                label: 'Paid',
                note: `${percent(funnel.paid, funnel.checkouts)} of checkouts · ${percent(funnel.paid, funnel.visits)} of visits`,
                value: funnel.paid,
                display: formatCount(funnel.paid),
              },
            ]}
          />
        </Card>
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-brand-white">Who’s coming</h2>
          <SplitBar
            label="Guests holding tickets"
            parts={[
              { label: 'came before', value: report.audience.returning },
              { label: 'first time', value: report.audience.new },
            ]}
          />
          <p className="text-sm">
            Waitlist: {report.waitlist.waiting} waiting · {report.waitlist.notified} messaged ·{' '}
            {report.waitlist.converted} bought
          </p>
        </Card>
      </div>

      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold text-brand-white">Where buyers came from</h2>
          <p className="text-xs">
            From link tags (utm_source=whatsapp), friends’ links, and the app a link was opened in. WhatsApp
            often hides itself, so tag the links you share.
          </p>
        </div>
        <BarList
          label="Paid orders by source"
          rows={report.sources.map((s) => ({
            key: s.source,
            label: s.label,
            note: `${formatCount(s.visits)} visits · ${formatNairaCompact(s.grossKobo)}`,
            value: s.orders,
            display: `${formatCount(s.orders)} orders`,
          }))}
        />
        {report.sources.length > 0 ? (
          <DataTable caption="Sources" head={['Source', 'Visits', 'Checkouts', 'Orders', 'Gross']}>
            {report.sources.map((s) => (
              <tr key={s.source}>
                <td>{s.label}</td>
                <td>{formatCount(s.visits)}</td>
                <td>{formatCount(s.checkouts)}</td>
                <td>{formatCount(s.orders)}</td>
                <td>{formatNaira(s.grossKobo)}</td>
              </tr>
            ))}
          </DataTable>
        ) : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-brand-white">Top promo codes</h2>
          {report.promoCodes.length === 0 ? (
            <p className="text-sm">No promo code was used.</p>
          ) : (
            <DataTable caption="Top promo codes" head={['Code', 'Orders', 'Discount', 'Gross']}>
              {report.promoCodes.map((p) => (
                <tr key={p.code}>
                  <td className="font-mono">{p.code}</td>
                  <td>{p.orders}</td>
                  <td>{formatNaira(p.discountKobo)}</td>
                  <td>{formatNaira(p.grossKobo)}</td>
                </tr>
              ))}
            </DataTable>
          )}
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-brand-white">Top referrers</h2>
          {report.referrers.length === 0 ? (
            <p className="text-sm">No sales from referral links yet.</p>
          ) : (
            <DataTable caption="Top referrers" head={['Who', 'Clicks', 'Orders', 'Gross']}>
              {report.referrers.map((r) => (
                <tr key={r.code}>
                  <td>
                    {r.name} <span className="text-xs">({r.kind === 'PROMOTER' ? 'promoter' : 'guest'})</span>
                  </td>
                  <td>{r.clicks}</td>
                  <td>{r.orders}</td>
                  <td>{formatNaira(r.grossKobo)}</td>
                </tr>
              ))}
            </DataTable>
          )}
        </Card>
      </div>
    </div>
  );
}
