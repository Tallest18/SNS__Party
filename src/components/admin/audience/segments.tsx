'use client';

/** Segments: saved filters over the audience. Broadcasts are sent to a segment. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import {
  describeRules,
  EMPTY_SEGMENT,
  people,
  segmentForm,
  segmentFormValues,
  SOURCE_LABEL,
  TIER_TYPE_LABEL,
  type SegmentFormValues,
} from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { useLoyaltyProgramme } from '@/lib/use-loyalty';
import type { AdminEvent, AudienceSegment, SegmentInput, SegmentReach } from '@/types/api';

export function ReachText({ reach }: { reach: SegmentReach }) {
  return (
    <span className="text-sm">
      <strong className="text-brand-white">{people(reach.total)}</strong> · can be messaged: WhatsApp{' '}
      {reach.whatsapp}, email {reach.email}, SMS {reach.sms}
    </span>
  );
}

export function Segments() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AudienceSegment | 'new' | null>(null);
  const segments = useQuery({ queryKey: ['admin', 'segments'], queryFn: api.admin.segments.list });
  const events = useQuery({ queryKey: ['admin', 'events'], queryFn: api.admin.events.list });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'segments'] });

  return (
    <div className="flex flex-col gap-4">
      {editing === null ? (
        <div>
          <Button onClick={() => setEditing('new')}>New segment</Button>
        </div>
      ) : (
        <SegmentBuilder
          key={editing === 'new' ? 'new' : editing.id}
          segment={editing === 'new' ? null : editing}
          events={events.data ?? []}
          onDone={async () => {
            await refresh();
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      {segments.isPending ? <p role="status">Loading…</p> : null}
      {segments.isError ? <Alert tone="danger">{errorMessage(segments.error)}</Alert> : null}
      <ul className="flex flex-col gap-3">
        {segments.data?.map((segment) => (
          <li key={segment.id}>
            <SegmentRow
              segment={segment}
              events={events.data ?? []}
              onEdit={() => setEditing(segment)}
              onChanged={refresh}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function SegmentRow({
  segment,
  events,
  onEdit,
  onChanged,
}: {
  segment: AudienceSegment;
  events: AdminEvent[];
  onEdit: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const toast = useToast();
  const loyaltyTiers = useLoyaltyProgramme().data?.tiers ?? [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm(`Delete the segment "${segment.name}"? The people in it are not deleted.`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.admin.segments.remove(segment.id);
      await onChanged();
      toast('Segment deleted');
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 font-bold text-brand-white">
            {segment.name}
            {segment.isSystem ? <Badge>Built in</Badge> : null}
          </span>
          {segment.rules ? (
            <span className="text-sm">
              {describeRules(segment.rules, { events, loyaltyTiers }).join(' · ')}
            </span>
          ) : (
            <span className="text-sm text-brand-danger">
              This segment uses a rule that no longer exists. Edit or delete it.
            </span>
          )}
          {segment.reach ? <ReachText reach={segment.reach} /> : null}
        </div>
        {!segment.isSystem ? (
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={onEdit} disabled={busy}>
              Edit
            </Button>
            <Button size="sm" variant="danger" onClick={() => void remove()} disabled={busy}>
              Delete
            </Button>
          </div>
        ) : null}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Card>
  );
}

function SegmentBuilder({
  segment,
  events,
  onDone,
  onCancel,
}: {
  segment: AudienceSegment | null;
  events: AdminEvent[];
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [reach, setReach] = useState<SegmentReach | null>(null);
  const loyaltyTiers = useLoyaltyProgramme().data?.tiers ?? [];
  const form = useForm<SegmentFormValues, unknown, SegmentInput>({
    resolver: zodResolver(segmentForm),
    defaultValues: segment ? segmentFormValues(segment.name, segment.rules ?? {}) : EMPTY_SEGMENT,
  });
  const { errors, isSubmitting } = form.formState;

  async function attempt(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }
  const save = form.handleSubmit((input) =>
    attempt(async () => {
      if (segment) await api.admin.segments.update(segment.id, input);
      else await api.admin.segments.create(input);
      toast('Segment saved');
      await onDone();
    }),
  );
  const count = form.handleSubmit((input) =>
    attempt(async () => setReach(await api.admin.segments.preview(input.rules))),
  );

  const partyOptions = (
    <>
      <option value="">Any</option>
      {events.map((event) => (
        <option key={event.id} value={event.id}>
          {event.title}
        </option>
      ))}
    </>
  );

  return (
    <Card>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold text-brand-white">
            {segment ? `Edit "${segment.name}"` : 'New segment'}
          </h2>
          <p className="text-sm">Fill in only what matters. People must match every rule you set.</p>
        </div>
        <Field label="Name" error={errors.name?.message} className="max-w-md">
          <Input placeholder="Lekki VIPs" maxLength={60} {...form.register('name')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Came to at least … parties" error={errors.attendedMin?.message}>
            <Input inputMode="numeric" placeholder="2" {...form.register('attendedMin')} />
          </Field>
          <Field
            label="Hasn't come in … days"
            hint="Only people who came before"
            error={errors.inactiveDays?.message}
          >
            <Input inputMode="numeric" placeholder="90" {...form.register('inactiveDays')} />
          </Field>
          <Field label="Spent at least (₦)" error={errors.spentMin?.message}>
            <Input inputMode="numeric" placeholder="50,000" {...form.register('spentMin')} />
          </Field>
          <Field label="Bought this kind of ticket">
            <Select {...form.register('boughtTierType')}>
              <option value="">Any</option>
              {Object.entries(TIER_TYPE_LABEL).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Has a ticket for">
            <Select {...form.register('hasTicketEventId')}>{partyOptions}</Select>
          </Field>
          <Field label="Has no ticket yet for">
            <Select {...form.register('noTicketEventId')}>{partyOptions}</Select>
          </Field>
          <Field label="Came to">
            <Select {...form.register('attendedEventId')}>{partyOptions}</Select>
          </Field>
          <Field label="On the waitlist for">
            <Select {...form.register('waitlistEventId')}>{partyOptions}</Select>
          </Field>
          {loyaltyTiers.length > 0 ? (
            <Field label="Is in loyalty tier">
              <Select {...form.register('loyaltyTierId')}>
                <option value="">Any</option>
                {loyaltyTiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <Field label="Joined through">
            <Select {...form.register('source')}>
              <option value="">Any</option>
              {Object.entries(SOURCE_LABEL).map(([source, label]) => (
                <option key={source} value={source}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Has one of these tags"
            hint="Separate with commas"
            error={errors.tags?.message}
            className="sm:col-span-2"
          >
            <Input placeholder="vip, lekki crew" {...form.register('tags')} />
          </Field>
        </div>
        {reach ? (
          <Alert>
            <ReachText reach={reach} />
          </Alert>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Working…' : 'Save segment'}
          </Button>
          <Button variant="outline" onClick={() => void count()} disabled={isSubmitting}>
            Count people
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
