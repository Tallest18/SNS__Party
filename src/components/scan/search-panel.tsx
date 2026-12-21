'use client';

/**
 * Manual look-up for guests whose QR won't scan (cracked screen, flat battery): search by name,
 * phone, order reference (SNS-…) or ticket code, then check the right ticket in.
 * Phones are masked by the API. Needs a connection.
 */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosTime } from '@/lib/utils';
import type { ScanSearchResult } from '@/types/api';

const STATUS: Record<ScanSearchResult['status'], { label: string; tone: 'success' | 'warning' | 'danger' }> =
  {
    VALID: { label: 'Not in yet', tone: 'success' },
    CHECKED_IN: { label: 'Already in', tone: 'warning' },
    VOID: { label: 'Cancelled', tone: 'danger' },
    REFUNDED: { label: 'Refunded', tone: 'danger' },
  };

export function SearchPanel({
  eventId,
  online,
  onCheckIn,
}: {
  eventId: string;
  online: boolean;
  onCheckIn: (ticketId: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [checking, setChecking] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    queryKey: ['scan-search', eventId, query],
    queryFn: ({ signal }) => api.scan.search(eventId, query, signal),
    enabled: online && query.length >= 2,
    staleTime: 0,
  });

  async function checkIn(ticketId: string) {
    setChecking(ticketId);
    try {
      await onCheckIn(ticketId);
      await results.refetch();
    } finally {
      setChecking(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-brand-white">Find a guest</span>
        <Input
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder="Name, phone, SNS-… or ticket code"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={80}
        />
      </label>
      {!online ? (
        <Alert tone="warning">Search needs a connection. QR codes can still be scanned offline.</Alert>
      ) : null}
      {results.isError ? <Alert tone="danger">{errorMessage(results.error)}</Alert> : null}
      {results.data && results.data.length === 0 ? <p>No tickets match “{query}” for this party.</p> : null}
      <ul className="flex flex-col gap-3">
        {results.data?.map((ticket) => {
          const status = STATUS[ticket.status];
          return (
            <li
              key={ticket.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-border bg-brand-surface p-4"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="truncate text-lg font-bold text-brand-white">{ticket.holderName}</p>
                <p className="text-sm">
                  {ticket.tierName} · <span className="font-mono">{ticket.code}</span>
                  {ticket.phone ? ` · ${ticket.phone}` : ''}
                </p>
                <p className="text-sm">
                  <Badge tone={status.tone}>{status.label}</Badge>{' '}
                  {ticket.priority ? <Badge tone="pink">Priority line</Badge> : null}
                  {ticket.checkedInAt ? ` at ${formatLagosTime(ticket.checkedInAt)}` : ''}
                </p>
              </div>
              {ticket.status === 'VALID' ? (
                <Button onClick={() => checkIn(ticket.id)} disabled={checking !== null}>
                  {checking === ticket.id ? 'Checking in…' : 'Check in'}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
