'use client';

/**
 * "A comparison across editions" (Section 4.9): pick a measure, see every edition side by side.
 * One measure at a time (never two scales on one chart); the latest edition is highlighted and the
 * rest stay grey, so "are we doing better than last time?" reads at a glance. The table has everything.
 */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { BarList, DataTable } from '@/components/admin/charts';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { EDITION_METRICS, formatCount, percent } from '@/lib/analytics';
import { errorMessage } from '@/lib/error-message';
import { formatLagosShortDate, formatNaira } from '@/lib/utils';

export function Editions({ initialSeriesId }: { initialSeriesId: string }) {
  const [seriesId, setSeriesId] = useState(initialSeriesId);
  const [metricKey, setMetricKey] = useState(EDITION_METRICS[0]!.key);
  const query = useQuery({
    queryKey: ['admin', 'analytics', 'editions', seriesId],
    queryFn: () => api.admin.analytics.editions(seriesId || undefined),
    placeholderData: (previous) => previous,
  });
  const metric = EDITION_METRICS.find((m) => m.key === metricKey) ?? EDITION_METRICS[0]!;
  const editions = query.data?.editions ?? [];
  const latest = editions.at(-1);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Compare editions</h1>
        <p className="text-sm">
          Up to the last 12 parties, oldest first. Drafts and cancelled parties are left out.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Field label="Series" className="min-w-52">
          <Select value={seriesId} onChange={(e) => setSeriesId(e.target.value)}>
            <option value="">All parties</option>
            {query.data?.series.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Measure" className="min-w-52">
          <Select value={metricKey} onChange={(e) => setMetricKey(e.target.value)}>
            {EDITION_METRICS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {query.isPending ? <p role="status">Loading…</p> : null}
      {query.isError ? <Alert tone="danger">{errorMessage(query.error)}</Alert> : null}
      {query.data && editions.length === 0 ? <p>No parties to compare yet.</p> : null}

      {editions.length > 0 ? (
        <div className={query.isFetching ? 'opacity-60 transition-opacity' : undefined}>
          <Card className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-brand-white">{metric.label}</h2>
            <BarList
              label={`${metric.label} for each edition`}
              emphasis
              rows={editions.map((e) => ({
                key: e.id,
                label: `${e.editionLabel || e.title}`,
                note: `${e.title} · ${formatLagosShortDate(e.startsAt)}${e.isPast ? '' : ' · still selling'}`,
                value: Math.max(0, metric.value(e)),
                display: metric.format(metric.value(e)),
                highlight: e.id === latest?.id,
              }))}
            />
          </Card>
        </div>
      ) : null}

      {editions.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-brand-white">Every measure</h2>
          <DataTable
            caption="Editions side by side"
            head={[
              'Edition',
              'Tickets',
              'Sold',
              'Gross',
              'Net',
              'Avg ticket',
              'Checked in',
              'Returning',
              'Visits bought',
            ]}
          >
            {editions.map((e) => (
              <tr key={e.id}>
                <td>
                  <Link
                    href={`/admin/events/${e.id}/analytics`}
                    className="text-brand-blue hover:text-brand-white"
                  >
                    {e.editionLabel || e.title}
                  </Link>
                  <span className="block text-xs">{formatLagosShortDate(e.startsAt)}</span>
                </td>
                <td>
                  {formatCount(e.ticketsSold)}
                  {e.compTickets ? <span className="block text-xs">+{e.compTickets} free</span> : null}
                </td>
                <td>{percent(e.ticketsSold + e.compTickets, e.capacity)}</td>
                <td>{formatNaira(e.grossKobo)}</td>
                <td>{formatNaira(e.netKobo)}</td>
                <td>{formatNaira(e.avgTicketKobo)}</td>
                <td>{percent(e.checkedIn, e.ticketsTotal)}</td>
                <td>{percent(e.returning, e.people)}</td>
                <td>{percent(e.paidVisits, e.visits)}</td>
              </tr>
            ))}
          </DataTable>
        </Card>
      ) : null}
    </div>
  );
}
