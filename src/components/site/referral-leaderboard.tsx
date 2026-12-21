'use client';

/**
 * Top inviters for a party. Only guests who chose to appear (My tickets → Invite friends) are
 * listed, with the name they picked and a count: never a phone number, code or link.
 * Hidden until somebody is on it.
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function ReferralLeaderboard({ eventSlug }: { eventSlug: string }) {
  const board = useQuery({
    queryKey: ['leaderboard', eventSlug],
    queryFn: () => api.public.leaderboard(eventSlug),
    staleTime: 60_000,
    retry: false,
  });
  const entries = board.data?.entries ?? [];
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="leaderboard-heading">
      <h2 id="leaderboard-heading" className="text-2xl font-bold text-brand-white">
        Who&apos;s bringing the squad
      </h2>
      <p className="mt-1 text-sm">Friends who bought tickets through each guest&apos;s invite link.</p>
      <ol className="mt-3 flex flex-col divide-y divide-brand-border rounded-2xl border border-brand-border bg-brand-surface">
        {entries.map((entry) => (
          <li key={`${entry.rank}-${entry.name}`} className="flex items-center gap-4 px-4 py-3">
            <span
              className={
                entry.rank === 1
                  ? 'w-8 text-xl font-extrabold text-brand-pink-bright'
                  : 'w-8 text-lg font-bold text-brand-grey'
              }
            >
              {entry.rank}
            </span>
            <span className="flex-1 font-semibold text-brand-white">{entry.name}</span>
            <span className="tabular-nums">
              {entry.friends} friend{entry.friends === 1 ? '' : 's'}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
