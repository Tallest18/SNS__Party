'use client';

import { useSyncExternalStore } from 'react';
import { timeUntil } from '@/lib/countdown';

// A shared one-second clock. The server snapshot is null, so the server HTML and the first client
// render match (no hydration mismatch); the numbers appear right after.
function subscribe(onTick: () => void) {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}
const getSnapshot = () => Math.floor(Date.now() / 1000);
const getServerSnapshot = () => null;

export function Countdown({ target, label = 'Party starts in' }: { target: string; label?: string }) {
  const nowSeconds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const left = nowSeconds === null ? null : timeUntil(target, new Date(nowSeconds * 1000));
  if (left?.done) return null;

  const units: [string, number | undefined][] = [
    ['days', left?.days],
    ['hrs', left?.hours],
    ['mins', left?.minutes],
    ['secs', left?.seconds],
  ];
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-grey">{label}</p>
      {/* Screen readers get one calm sentence instead of a number changing every second. */}
      <p className="sr-only">
        {left ? `${left.days} days, ${left.hours} hours and ${left.minutes} minutes` : 'Loading countdown'}
      </p>
      <div aria-hidden="true" className="mt-2 flex gap-2">
        {units.map(([unit, value]) => (
          <div
            key={unit}
            className="flex w-16 flex-col items-center rounded-xl border border-brand-border bg-brand-surface py-2"
          >
            <span className="font-display text-3xl leading-none text-brand-white tabular-nums">
              {value === undefined ? '--' : String(value).padStart(2, '0')}
            </span>
            <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-widest text-brand-grey">
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
