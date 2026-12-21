'use client';

/**
 * Guest list (Section 4.9 "guest list export (CSV/PDF)"). The page itself is the PDF: "Print / save
 * as PDF" uses the phone's or laptop's own print dialog, and the admin menu and buttons are hidden in
 * print. Phone numbers are masked and only the end of each ticket code is shown (the API does that).
 * Each opening and download is in the activity log.
 */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { saveFile } from '@/lib/download';
import { errorMessage } from '@/lib/error-message';
import { formatLagosClock, formatLagosDateTime } from '@/lib/utils';

export function GuestListView({ eventId }: { eventId: string }) {
  const toast = useToast();
  const [filter, setFilter] = useState('');
  const [downloading, setDownloading] = useState(false);
  const query = useQuery({
    queryKey: ['admin', 'guest-list', eventId],
    queryFn: () => api.admin.events.guestList(eventId),
    staleTime: 60_000,
  });

  async function downloadCsv() {
    setDownloading(true);
    try {
      saveFile(await api.admin.events.guestListCsv(eventId));
      toast('Guest list downloaded', 'success');
    } catch (error) {
      toast(errorMessage(error), 'danger');
    } finally {
      setDownloading(false);
    }
  }

  if (query.isPending) return <p role="status">Loading…</p>;
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;

  const list = query.data;
  const needle = filter.trim().toLowerCase();
  const guests = needle
    ? list.guests.filter((g) => `${g.name} ${g.boughtBy ?? ''} ${g.codeEnd}`.toLowerCase().includes(needle))
    : list.guests;

  return (
    <div className="flex flex-col gap-4 print:text-black">
      <div className="print:hidden">
        <Link href={`/admin/events/${eventId}`} className="text-sm text-brand-blue hover:underline">
          ← {list.event.title}
        </Link>
      </div>
      <div>
        <h1 className="font-display text-4xl text-brand-white print:text-2xl print:text-black">
          Guest list: {list.event.title}
        </h1>
        <p className="text-sm print:text-black">
          {formatLagosDateTime(list.event.startsAt)}
          {list.event.venue ? ` · ${list.event.venue}` : ''} · {list.totals.guests} guests ·{' '}
          {list.totals.checkedIn} checked in · printed {formatLagosDateTime(list.generatedAt)}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2 print:hidden">
        <Button onClick={() => window.print()}>Print / save as PDF</Button>
        <Button variant="outline" disabled={downloading} onClick={() => void downloadCsv()}>
          {downloading ? 'Preparing…' : 'Download CSV'}
        </Button>
        <label className="ml-auto flex min-w-56 flex-col gap-1 text-sm">
          <span>Find a guest</span>
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Name or last 4 of the code"
          />
        </label>
      </div>
      <p className="text-xs print:hidden">
        Numbers are masked and only the last 4 characters of each ticket code are shown, so a lost printout
        can’t get anyone in. Each download is in the activity log.
      </p>

      {list.guests.length === 0 ? <p>No tickets yet.</p> : null}
      {guests.length > 0 ? (
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[36rem] text-left text-sm print:min-w-0 print:text-xs">
            <caption className="sr-only">Guests for {list.event.title}</caption>
            <thead>
              <tr className="text-xs uppercase tracking-wider print:text-black">
                <th scope="col" className="w-8 py-2 pr-2">
                  <span className="sr-only">Arrived</span>
                </th>
                <th scope="col" className="py-2 pr-3">
                  Name
                </th>
                <th scope="col" className="py-2 pr-3">
                  Ticket
                </th>
                <th scope="col" className="py-2 pr-3">
                  Code ends
                </th>
                <th scope="col" className="py-2 pr-3">
                  Phone
                </th>
                <th scope="col" className="py-2 pr-3">
                  Checked in
                </th>
              </tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-brand-border [&_td]:py-2 [&_td]:pr-3 print:[&_td]:border-black/30 print:[&_td]:text-black">
              {guests.map((guest, index) => (
                <tr key={`${guest.codeEnd}-${index}`} className="break-inside-avoid">
                  <td aria-hidden>
                    <span className="inline-block size-4 rounded border border-brand-grey print:border-black" />
                  </td>
                  <td className="text-brand-white print:text-black">
                    {guest.name}
                    {guest.isComp ? <span className="ml-2 text-xs">(free)</span> : null}
                    {guest.boughtBy ? (
                      <span className="block text-xs">bought by {guest.boughtBy}</span>
                    ) : null}
                  </td>
                  <td>{guest.tier}</td>
                  <td className="font-mono">…{guest.codeEnd}</td>
                  <td className="tabular-nums">{guest.phone}</td>
                  <td>{guest.checkedInAt ? formatLagosClock(guest.checkedInAt) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : list.guests.length > 0 ? (
        <p>No guest matches “{filter}”.</p>
      ) : null}
    </div>
  );
}
