'use client';

/**
 * Small chart pieces for the admin dashboard, built from plain HTML (no chart library to download).
 *
 * Rules they follow (dataviz method): one series = one colour (brand blue); the one item that
 * matters can be emphasised and the rest stay grey; thin bars with rounded data ends on one baseline;
 * hairline gridlines; text always in text colours, never the bar colour; every value is reachable
 * without hovering (labels or the "Show as a table" view); hover and keyboard focus show the same readout.
 */
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { niceMax } from '@/lib/analytics';
import { cn } from '@/lib/utils';

// ── Stat tile ──

export function StatTile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-brand-border bg-brand-surface p-4">
      <p className="text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-brand-white">{value}</p>
      {note ? <p className="mt-1 text-xs">{note}</p> : null}
    </div>
  );
}

// ── Column chart (one series over time) ──

export interface Column {
  key: string;
  /** Under the axis and in the readout: "19 Dec". */
  label: string;
  value: number;
  /** Extra line in the readout and the table: "3 orders · 5 tickets". */
  detail?: string;
}

export function ColumnChart({
  title,
  columns,
  format,
  formatAxis = format,
  height = 160,
}: {
  title: string;
  columns: Column[];
  format: (value: number) => string;
  formatAxis?: (value: number) => string;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const top = niceMax(Math.max(0, ...columns.map((c) => c.value)));
  const count = columns.length;
  const current = active === null ? null : columns[active];

  function pick(clientX: number) {
    const box = plot.current?.getBoundingClientRect();
    if (!box || count === 0) return;
    const index = Math.floor(((clientX - box.left) / box.width) * count);
    setActive(Math.min(count - 1, Math.max(0, index)));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (count === 0) return;
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -count, End: count };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    setActive((index) => Math.min(count - 1, Math.max(0, (index ?? count - 1) + move)));
  }

  if (count === 0) return <p className="text-sm">No sales yet.</p>;

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex gap-2">
        <div
          aria-hidden
          className="flex shrink-0 flex-col justify-between text-right text-xs tabular-nums"
          style={{ height }}
        >
          <span>{formatAxis(top)}</span>
          <span>{formatAxis(top / 2)}</span>
          <span>{formatAxis(0)}</span>
        </div>
        <div
          ref={plot}
          role="group"
          tabIndex={0}
          aria-label={`${title}. Use the left and right arrow keys to read each column.`}
          className="relative min-w-0 flex-1 touch-pan-y rounded-sm"
          style={{ height }}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
        >
          {[0, 50, 100].map((at) => (
            <div
              key={at}
              aria-hidden
              className="absolute inset-x-0 border-t border-brand-border"
              style={{ bottom: `${at}%` }}
            />
          ))}
          <div aria-hidden className="absolute inset-0 flex items-end gap-[2px]">
            {columns.map((column, index) => (
              <div key={column.key} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <div
                  className={cn(
                    'w-full max-w-6 rounded-t bg-brand-blue transition-[filter]',
                    active === index && 'brightness-125',
                  )}
                  style={{ height: `${(column.value / top) * 100}%` }}
                />
              </div>
            ))}
          </div>
          {current && active !== null ? (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 w-max max-w-48 -translate-x-1/2 rounded-lg border border-brand-border bg-brand-surface-raised px-3 py-2 text-xs shadow-lg"
              style={{ left: `${Math.min(85, Math.max(15, ((active + 0.5) / count) * 100))}%` }}
            >
              <p className="text-sm font-semibold text-brand-white">{format(current.value)}</p>
              <p>{current.label}</p>
              {current.detail ? <p>{current.detail}</p> : null}
            </div>
          ) : null}
        </div>
      </div>
      <div aria-hidden className="flex justify-between pl-12 text-xs">
        <span>{columns[0]?.label}</span>
        {count > 2 ? <span>{columns[Math.floor(count / 2)]?.label}</span> : null}
        <span>{columns[count - 1]?.label}</span>
      </div>
      <TableView caption={title} head={['Day', 'Value', '']}>
        {columns.map((c) => (
          <tr key={c.key}>
            <td>{c.label}</td>
            <td className="tabular-nums">{format(c.value)}</td>
            <td>{c.detail ?? ''}</td>
          </tr>
        ))}
      </TableView>
    </figure>
  );
}

// ── Bars, one row each (ranked lists and meters) ──

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** The number printed at the end of the bar. */
  display: string;
  /** A small line under the name: "12 orders · ₦240k". */
  note?: string;
  /** Meter: the bar is a share of this row's own limit (capacity), shown as a track. */
  limit?: number;
  /** Emphasis: this row in the accent colour, the others grey. */
  highlight?: boolean;
}

export function BarList({
  rows,
  emphasis = false,
  label,
}: {
  rows: BarRow[];
  /** Grey every row except the highlighted ones. */
  emphasis?: boolean;
  /** Screen-reader name for the list. */
  label: string;
}) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-sm">Nothing yet.</p>;
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {rows.map((row) => {
        const whole = row.limit ?? top;
        const width = whole > 0 ? Math.min(100, (row.value / whole) * 100) : 0;
        return (
          <li
            key={row.key}
            className="grid grid-cols-1 gap-1 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:items-center sm:gap-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm text-brand-white">{row.label}</p>
              {row.note ? <p className="truncate text-xs">{row.note}</p> : null}
            </div>
            <div className="flex items-center gap-2">
              <div
                aria-hidden
                className={cn(
                  'h-3 min-w-0 flex-1 rounded-r',
                  row.limit !== undefined && 'rounded bg-brand-surface-raised',
                )}
              >
                <div
                  className={cn(
                    'h-full rounded-r',
                    row.limit !== undefined && 'rounded',
                    emphasis && !row.highlight ? 'bg-brand-grey/40' : 'bg-brand-blue',
                  )}
                  style={{ width: `${width}%` }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-sm tabular-nums text-brand-white">
                {row.display}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ── One whole, two or three parts (thin segmented bar + legend) ──

const PART_COLOURS = ['bg-brand-blue', 'bg-brand-pink', 'bg-brand-grey/40'] as const;

export function SplitBar({ parts, label }: { parts: { label: string; value: number }[]; label: string }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  if (total === 0) return <p className="text-sm">Nothing yet.</p>;
  return (
    <div className="flex flex-col gap-2">
      <div
        role="img"
        aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}
        className="flex h-2 gap-[2px]"
      >
        {parts.map((part, index) =>
          part.value > 0 ? (
            <div
              key={part.label}
              className={cn('h-full rounded-full', PART_COLOURS[index])}
              style={{ width: `${(part.value / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {parts.map((part, index) => (
          <li key={part.label} className="flex items-center gap-2">
            <span aria-hidden className={cn('size-2.5 rounded-full', PART_COLOURS[index])} />
            <span className="text-brand-white tabular-nums">{part.value.toLocaleString('en-NG')}</span>
            <span>
              {part.label} ({Math.round((part.value / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Table view ──

export function TableView({
  caption,
  head,
  children,
}: {
  caption: string;
  head: string[];
  children: ReactNode;
}) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-brand-blue hover:text-brand-white">Show as a table</summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-xs uppercase tracking-wider">
              {head.map((h, i) => (
                <th key={i} scope="col" className="py-1 pr-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_td]:border-t [&_td]:border-brand-border [&_td]:py-1 [&_td]:pr-3">
            {children}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** A plain data table that scrolls sideways on a phone instead of squashing. */
export function DataTable({
  caption,
  head,
  children,
}: {
  caption: string;
  head: string[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-xs uppercase tracking-wider">
            {head.map((h, i) => (
              <th key={i} scope="col" className={cn('py-2 pr-3 font-semibold', i > 0 && 'text-right')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-t [&_td]:border-brand-border [&_td]:py-2 [&_td]:pr-3 [&_td:not(:first-child)]:text-right [&_td:not(:first-child)]:tabular-nums">
          {children}
        </tbody>
      </table>
    </div>
  );
}
