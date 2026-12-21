'use client';

/**
 * What guests said (Section 4.7). Staff read everything and choose the best for the home page. Only
 * comments whose writer ticked "SNS may show this" can be approved; the API checks that too.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Tabs } from '@/components/admin/tabs';
import { Stars } from '@/components/feedback/stars';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDate } from '@/lib/utils';
import type { AdminTestimonial, TestimonialStatus } from '@/types/api';

const STATUSES: { id: TestimonialStatus; label: string }[] = [
  { id: 'PENDING', label: 'To read' },
  { id: 'APPROVED', label: 'On the home page' },
  { id: 'REJECTED', label: 'Not shown' },
];
const KEY = ['admin', 'testimonials'];

export function FeedbackAdmin() {
  const [status, setStatus] = useState<TestimonialStatus>('PENDING');
  const [eventId, setEventId] = useState('');
  const events = useQuery({ queryKey: ['admin', 'events'], queryFn: api.admin.events.list });
  const list = useQuery({
    queryKey: [...KEY, status, eventId],
    queryFn: () => api.admin.testimonials.list({ status, ...(eventId ? { eventId } : {}) }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-brand-white">Feedback</h1>
          <p className="text-sm">
            {list.data && list.data.averageRating !== null
              ? `${list.data.averageRating} out of 5 from ${list.data.answers} ${list.data.answers === 1 ? 'answer' : 'answers'}`
              : 'Guests get a link to answer after every party.'}
          </p>
        </div>
        <Field label="Party" className="min-w-56">
          <Select value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">All parties</option>
            {events.data?.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Tabs
        label="Feedback"
        tabs={STATUSES.map(({ id, label }) => ({
          id,
          label: list.data ? `${label} (${list.data.counts[id]})` : label,
        }))}
        value={status}
        onChange={setStatus}
      >
        {list.isPending ? <p role="status">Loading…</p> : null}
        {list.isError ? <Alert tone="danger">{errorMessage(list.error)}</Alert> : null}
        {list.data?.data.length === 0 ? <p>Nothing here.</p> : null}
        <ul className="grid gap-4 md:grid-cols-2">
          {list.data?.data.map((item) => (
            <li key={item.id}>
              <FeedbackCard item={item} />
            </li>
          ))}
        </ul>
      </Tabs>
    </div>
  );
}

function FeedbackCard({ item }: { item: AdminTestimonial }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canShow = item.allowPublic && Boolean(item.comment);

  async function decide(status: 'APPROVED' | 'REJECTED') {
    setBusy(true);
    setError(null);
    try {
      await api.admin.testimonials.decide(item.id, status);
      await queryClient.invalidateQueries({ queryKey: KEY });
      toast(status === 'APPROVED' ? 'It can now appear on the home page' : 'Kept off the home page');
    } catch (failure) {
      setError(errorMessage(failure));
      // The guest may have changed it in the meantime: show the new text.
      await queryClient.invalidateQueries({ queryKey: KEY });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex h-full flex-col items-start gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <Stars rating={item.rating} className="text-xl" />
        {item.allowPublic ? <Badge tone="success">May be shown</Badge> : <Badge>Private</Badge>}
      </div>
      {item.comment ? (
        <p className="whitespace-pre-line text-brand-white">{item.comment}</p>
      ) : (
        <p className="text-sm">Only a rating, no comment.</p>
      )}
      <p className="mt-auto text-sm">
        {item.contact ? item.contact.name : 'A guest'}
        {item.contact?.phone ? ` (${item.contact.phone})` : ''} · {item.event.title} ·{' '}
        {formatLagosDate(item.createdAt)}
        {item.allowPublic && item.displayName ? (
          <span className="block">Shown as: {item.displayName}</span>
        ) : null}
      </p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        {canShow && item.status !== 'APPROVED' ? (
          <Button size="sm" disabled={busy} onClick={() => void decide('APPROVED')}>
            Show on the home page
          </Button>
        ) : null}
        {item.status !== 'REJECTED' ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide('REJECTED')}>
            {item.status === 'APPROVED' ? 'Take it off' : 'Don’t show'}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
