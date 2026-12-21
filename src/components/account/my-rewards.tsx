'use client';

/** Points, tier, what the next tier brings, how to earn, and the history (Section 4.8). */
import { useQuery } from '@tanstack/react-query';
import { Alert, Badge, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { pointsText, signedPoints, tierPerks, tierProgress } from '@/lib/loyalty';
import { cn, formatLagosShortDate, formatNaira } from '@/lib/utils';
import type { MyLoyalty } from '@/types/api';

export function MyRewards() {
  const loyalty = useQuery({ queryKey: ['my-loyalty'], queryFn: api.me.loyalty.get });
  if (loyalty.isPending) return <p role="status">Loading your rewards…</p>;
  if (loyalty.isError) return <Alert tone="danger">{errorMessage(loyalty.error)}</Alert>;
  const data = loyalty.data;

  return (
    <div className="flex flex-col gap-6">
      {data.enabled ? null : (
        <Alert tone="info">The rewards programme is paused right now. Your points are safe.</Alert>
      )}
      <Standing loyalty={data} />
      {data.enabled ? <HowToEarn earn={data.earn} /> : null}
      {data.tiers.length > 0 ? <Tiers loyalty={data} /> : null}
      <History history={data.history} />
    </div>
  );
}

function Standing({ loyalty: { points, tier, nextTier } }: { loyalty: MyLoyalty }) {
  const progress = nextTier ? tierProgress(points, tier?.minPoints ?? 0, nextTier.minPoints) : 100;
  return (
    <Card className="flex flex-col gap-4 border-brand-pink/40">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm">Your points</p>
          <p className="font-display text-6xl text-brand-white">{points.toLocaleString('en-NG')}</p>
        </div>
        {tier ? <p className="font-display text-3xl text-brand-pink">{tier.name}</p> : null}
      </div>
      {nextTier ? (
        <div>
          <div
            role="progressbar"
            aria-label={`Progress to ${nextTier.name}`}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 overflow-hidden rounded-full bg-brand-surface-raised"
          >
            <div className="h-full rounded-full bg-brand-blue" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-sm">
            <strong className="text-brand-white">{pointsText(nextTier.pointsToGo)}</strong> to go until{' '}
            {nextTier.name}.
          </p>
        </div>
      ) : tier ? (
        <p className="text-sm">You&apos;re at the top. Nobody has more secrets than you.</p>
      ) : null}
    </Card>
  );
}

function HowToEarn({ earn }: { earn: MyLoyalty['earn'] }) {
  const ways = [
    `1 point for every ${formatNaira(earn.nairaPerPoint * 100)} you spend on tickets`,
    ...(earn.checkInPoints > 0 ? [`${pointsText(earn.checkInPoints)} when you come to the party`] : []),
    ...(earn.referralPoints > 0
      ? [`${pointsText(earn.referralPoints)} when a friend buys with your link and comes`]
      : []),
    ...(earn.feedbackPoints > 0 ? [`${pointsText(earn.feedbackPoints)} when you tell us how it was`] : []),
  ];
  return (
    <section aria-labelledby="earn-heading">
      <h2 id="earn-heading" className="text-xl font-bold text-brand-white">
        How you earn
      </h2>
      <ul className="mt-2 list-inside list-disc">
        {ways.map((way) => (
          <li key={way}>{way}</li>
        ))}
      </ul>
    </section>
  );
}

function Tiers({ loyalty: { tiers, tier: mine } }: { loyalty: MyLoyalty }) {
  return (
    <section aria-labelledby="tiers-heading">
      <h2 id="tiers-heading" className="text-xl font-bold text-brand-white">
        What you get
      </h2>
      <ol className="mt-3 grid gap-4 sm:grid-cols-3">
        {tiers.map((tier) => (
          <li key={tier.id}>
            <Card className={cn('h-full', tier.id === mine?.id ? 'border-brand-pink' : undefined)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-brand-white">{tier.name}</h3>
                {tier.id === mine?.id ? <Badge tone="pink">You</Badge> : null}
              </div>
              <p className="text-sm">From {pointsText(tier.minPoints)}</p>
              <ul className="mt-3 flex flex-col gap-1 text-sm">
                {tierPerks(tier).map((perk) => (
                  <li key={perk}>{perk}</li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

function History({ history }: { history: MyLoyalty['history'] }) {
  return (
    <section aria-labelledby="history-heading">
      <h2 id="history-heading" className="text-xl font-bold text-brand-white">
        History
      </h2>
      {history.length === 0 ? (
        <p className="mt-2">No points yet. Your first ticket starts it.</p>
      ) : (
        <ul className="mt-2 divide-y divide-brand-border">
          {history.map((entry) => (
            <li key={entry.id} className="flex items-baseline justify-between gap-4 py-2">
              <span>
                <span className="text-brand-white">{entry.text}</span>{' '}
                <span className="text-sm">{formatLagosShortDate(entry.createdAt)}</span>
              </span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  entry.points < 0 ? 'text-brand-grey' : 'text-brand-success',
                )}
              >
                {signedPoints(entry.points)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
