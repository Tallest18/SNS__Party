'use client';

/**
 * Full-screen answer at the door: green = let in, amber = already used, red = stop.
 * Readable at arm's length in a dark room. A green screen clears itself; amber and red stay until
 * staff tap "Next guest", so nobody waves a problem through without reading it.
 */
import { useEffect, useEffectEvent } from 'react';
import type { ScanDisplay } from '@/lib/scanner/offline';
import { cn } from '@/lib/utils';

const TONE_CLASS: Record<ScanDisplay['tone'], string> = {
  valid: 'bg-brand-success text-brand-black',
  used: 'bg-brand-warning text-brand-black',
  invalid: 'bg-red-700 text-brand-white',
};

const VALID_CLEARS_AFTER_MS = 2500;

export function ResultOverlay({ display, onDismiss }: { display: ScanDisplay; onDismiss: () => void }) {
  const clear = useEffectEvent(() => onDismiss());
  useEffect(() => {
    if (display.tone !== 'valid') return;
    const timer = setTimeout(() => clear(), VALID_CLEARS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [display]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="scan-result-headline"
      aria-describedby="scan-result-detail"
      data-testid="scan-result"
      data-tone={display.tone}
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-between gap-6 px-6 py-10 text-center',
        TONE_CLASS[display.tone],
      )}
      onClick={display.tone === 'valid' ? onDismiss : undefined}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <p id="scan-result-headline" className="text-6xl leading-none font-black tracking-tight sm:text-7xl">
          {display.headline}
        </p>
        {display.name ? <p className="text-4xl font-bold break-words">{display.name}</p> : null}
        {display.tier ? (
          <p className="rounded-full border-2 border-current px-5 py-1 text-2xl font-bold uppercase">
            {display.tier}
          </p>
        ) : null}
        {display.priority ? (
          <p className="rounded-xl bg-black/85 px-5 py-2 text-2xl font-bold text-brand-white">
            Priority line
          </p>
        ) : null}
        {display.code ? <p className="font-mono text-lg opacity-80">{display.code}</p> : null}
        <p id="scan-result-detail" className="max-w-md text-xl font-semibold">
          {display.detail}
        </p>
        {display.offline ? (
          <p className="rounded-full bg-black/20 px-4 py-1 text-sm font-bold uppercase">Checked offline</p>
        ) : null}
      </div>
      <button
        type="button"
        autoFocus
        onClick={onDismiss}
        className="h-16 w-full max-w-md rounded-full bg-black/85 text-xl font-bold text-brand-white"
      >
        Next guest
      </button>
    </div>
  );
}
