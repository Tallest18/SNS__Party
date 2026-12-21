'use client';

/** Live door counts: how many are in, per tier. Refreshes every 15 seconds while online. */
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosTime } from '@/lib/utils';

export function CountsPanel({ eventId, online }: { eventId: string; online: boolean }) {
  const stats = useQuery({
    queryKey: ['scan-stats', eventId],
    queryFn: () => api.scan.stats(eventId),
    enabled: online,
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
  const data = stats.data;

  return (
    <div className="flex flex-col gap-4">
      {!online ? <Alert tone="warning">Offline: counts update when the phone is back online.</Alert> : null}
      {stats.isError ? <Alert tone="danger">{errorMessage(stats.error)}</Alert> : null}
      {data ? (
        <>
          <div className="rounded-2xl border border-brand-border bg-brand-surface p-6 text-center">
            <p className="text-sm font-semibold uppercase">Checked in</p>
            <p className="text-6xl font-black text-brand-white" data-testid="checked-in-count">
              {data.checkedIn}
              <span className="text-3xl text-brand-grey"> / {data.total}</span>
            </p>
            <p className="mt-2 text-xs">Updated {formatLagosTime(data.updatedAt)}</p>
          </div>
          <ul className="flex flex-col gap-3">
            {data.tiers.map((tier) => {
              const percent = tier.total ? Math.round((tier.checkedIn / tier.total) * 100) : 0;
              return (
                <li key={tier.tierId} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-brand-white">{tier.name}</span>
                    <span>
                      {tier.checkedIn} / {tier.total}
                    </span>
                  </div>
                  <div
                    className="h-3 overflow-hidden rounded-full bg-brand-surface-raised"
                    role="progressbar"
                    aria-label={`${tier.name} checked in`}
                    aria-valuemin={0}
                    aria-valuemax={tier.total}
                    aria-valuenow={tier.checkedIn}
                  >
                    <div className="h-full rounded-full bg-brand-pink" style={{ width: `${percent}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : stats.isPending && online ? (
        <p role="status">Loading counts…</p>
      ) : null}
    </div>
  );
}
