'use client';

/** The inbox for "Partner with us / book SNS". Details are shown in full: staff need them to answer. */
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { ENQUIRY_KIND_LABEL, ENQUIRY_STATUS_LABEL } from '@/lib/enquiries';
import { errorMessage } from '@/lib/error-message';
import { formatPhoneInternational, whatsappLink } from '@/lib/phone';
import { formatLagosDate, formatLagosDateTime } from '@/lib/utils';
import type { AdminEnquiry, EnquiryStatus } from '@/types/api';

const KEY = ['admin', 'enquiries'];
const STATUS_TONE = { NEW: 'pink', IN_PROGRESS: 'blue', CLOSED: 'neutral' } as const;

export function EnquiriesAdmin() {
  const [status, setStatus] = useState<EnquiryStatus | ''>('');
  const list = useInfiniteQuery({
    queryKey: [...KEY, status],
    queryFn: ({ pageParam }) =>
      api.admin.enquiries.list({
        ...(status ? { status } : {}),
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: '',
    getNextPageParam: (page) => page.nextCursor,
  });
  const enquiries = list.data?.pages.flatMap((page) => page.data) ?? [];
  const waiting = list.data?.pages[0]?.newCount ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-brand-white">Enquiries</h1>
          <p className="text-sm">
            {waiting > 0 ? `${waiting} new, waiting for an answer.` : 'Brands, sponsors and private parties.'}
          </p>
        </div>
        <Field label="Show" className="min-w-44">
          <Select value={status} onChange={(e) => setStatus(e.target.value as EnquiryStatus | '')}>
            <option value="">All</option>
            {Object.entries(ENQUIRY_STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {list.isPending ? <p role="status">Loading…</p> : null}
      {list.isError ? <Alert tone="danger">{errorMessage(list.error)}</Alert> : null}
      {list.data && enquiries.length === 0 ? (
        <p>Nothing here yet. The form is on the site under “Partner with us or book SNS”.</p>
      ) : null}
      <ul className="flex flex-col gap-4">
        {enquiries.map((enquiry) => (
          <li key={enquiry.id}>
            <EnquiryCard enquiry={enquiry} />
          </li>
        ))}
      </ul>
      {list.hasNextPage ? (
        <Button
          variant="outline"
          className="self-center"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </Button>
      ) : null}
    </div>
  );
}

function EnquiryCard({ enquiry }: { enquiry: AdminEnquiry }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [notes, setNotes] = useState(enquiry.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function attempt(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: KEY });
      toast(done);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    enquiry.company,
    enquiry.preferredDate ? `For ${formatLagosDate(enquiry.preferredDate)}` : null,
    enquiry.budget ? `Budget: ${enquiry.budget}` : null,
  ].filter(Boolean);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-brand-white">{enquiry.name}</h2>
          <p className="text-sm">
            {ENQUIRY_KIND_LABEL[enquiry.kind]} · {formatLagosDateTime(enquiry.createdAt)}
          </p>
          {facts.length > 0 ? <p className="text-sm text-brand-white">{facts.join(' · ')}</p> : null}
        </div>
        <Badge tone={STATUS_TONE[enquiry.status]}>{ENQUIRY_STATUS_LABEL[enquiry.status]}</Badge>
      </div>
      <p className="whitespace-pre-line text-brand-white">{enquiry.message}</p>
      <div className="flex flex-wrap gap-2">
        {enquiry.phone ? (
          <ExternalButtonLink
            size="sm"
            variant="whatsapp"
            href={whatsappLink(
              enquiry.phone,
              `Hi ${enquiry.name}, this is SNS. Thank you for your message! `,
            )}
          >
            WhatsApp {formatPhoneInternational(enquiry.phone)}
          </ExternalButtonLink>
        ) : null}
        {enquiry.email ? (
          <ExternalButtonLink
            size="sm"
            variant="outline"
            href={`mailto:${encodeURIComponent(enquiry.email)}`}
          >
            {enquiry.email}
          </ExternalButtonLink>
        ) : null}
      </div>
      <Field label="Notes for the team">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} />
      </Field>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        {notes.trim() !== (enquiry.notes ?? '') ? (
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              void attempt(
                () => api.admin.enquiries.update(enquiry.id, { notes: notes.trim() || null }),
                'Notes saved',
              )
            }
          >
            Save notes
          </Button>
        ) : null}
        {(Object.keys(ENQUIRY_STATUS_LABEL) as EnquiryStatus[])
          .filter((next) => next !== enquiry.status)
          .map((next) => (
            <Button
              key={next}
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void attempt(
                  () => api.admin.enquiries.update(enquiry.id, { status: next }),
                  `Marked as ${ENQUIRY_STATUS_LABEL[next].toLowerCase()}`,
                )
              }
            >
              Mark as {ENQUIRY_STATUS_LABEL[next].toLowerCase()}
            </Button>
          ))}
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={() => {
            if (!window.confirm(`Delete the message from ${enquiry.name}? This cannot be undone.`)) return;
            void attempt(() => api.admin.enquiries.remove(enquiry.id), 'Enquiry deleted');
          }}
        >
          Delete
        </Button>
      </div>
    </Card>
  );
}
