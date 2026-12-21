'use client';

/** Create / edit an event. Dates are typed in LAGOS time whatever the device timezone. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Label, Select, Textarea } from '@/components/ui/input';
import { eventForm, venueForm, type EventFormValues, type VenueFormValues } from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { toLagosInputValue } from '@/lib/utils';
import type { AdminEvent, EventInput } from '@/types/api';

export function eventToFormValues(event: AdminEvent): EventFormValues {
  return {
    seriesId: event.series.id,
    title: event.title,
    slug: event.slug,
    editionLabel: event.editionLabel,
    editionSort: String(event.editionSort),
    theme: event.theme ?? '',
    tagline: event.tagline ?? '',
    description: event.description ?? '',
    startsAt: toLagosInputValue(event.startsAt),
    endsAt: toLagosInputValue(event.endsAt),
    doorsOpenAt: toLagosInputValue(event.doorsOpenAt),
    venueId: event.venue?.id ?? '',
    venueRevealMode: event.venueRevealMode,
    venueRevealHoursBefore: event.venueRevealHoursBefore ? String(event.venueRevealHoursBefore) : '',
    minAge: String(event.minAge),
    dressCode: event.dressCode ?? '',
    maxTicketsPerBuyer: String(event.maxTicketsPerBuyer),
    waitlistEnabled: event.waitlistEnabled,
  };
}

const NEW_EVENT: EventFormValues = {
  seriesId: '',
  title: '',
  slug: '',
  editionLabel: '',
  editionSort: '1',
  theme: '',
  tagline: '',
  description: '',
  startsAt: '',
  endsAt: '',
  doorsOpenAt: '',
  venueId: '',
  venueRevealMode: 'AFTER_PURCHASE',
  venueRevealHoursBefore: '',
  minAge: '18',
  dressCode: '',
  maxTicketsPerBuyer: '10',
  waitlistEnabled: true,
};

export function EventForm({ event, onSaved }: { event?: AdminEvent; onSaved: (event: AdminEvent) => void }) {
  const queryClient = useQueryClient();
  const series = useQuery({ queryKey: ['admin', 'series'], queryFn: api.admin.series.list });
  const venues = useQuery({ queryKey: ['admin', 'venues'], queryFn: api.admin.venues.list });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [addingVenue, setAddingVenue] = useState(false);

  const form = useForm<EventFormValues, unknown, EventInput>({
    resolver: zodResolver(eventForm),
    defaultValues: event ? eventToFormValues(event) : NEW_EVENT,
  });
  const { errors, isSubmitting } = form.formState;
  const revealMode = useWatch({ control: form.control, name: 'venueRevealMode' });

  // New events: pick the first series automatically and suggest the next edition number.
  useEffect(() => {
    const first = series.data?.[0];
    if (!event && first && form.getValues('seriesId') === '') {
      form.setValue('seriesId', first.id);
      form.setValue('editionSort', String(first.editions + 1));
    }
  }, [event, series.data, form]);

  const slugLocked = Boolean(event && event.status !== 'DRAFT');

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={form.handleSubmit(async (input) => {
        setError(null);
        setSaved(false);
        try {
          const body: EventInput = slugLocked ? { ...input, slug: undefined } : input;
          const result = event
            ? await api.admin.events.update(event.id, body)
            : await api.admin.events.create(body);
          await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
          setSaved(true);
          onSaved(result);
        } catch (e) {
          setError(errorMessage(e));
        }
      })}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {saved ? <Alert tone="success">Saved.</Alert> : null}

      <Card className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" error={errors.title?.message} className="sm:col-span-2">
          <Input placeholder="SNS Mainland Christmas House Party" {...form.register('title')} />
        </Field>
        <Field label="Series" error={errors.seriesId?.message}>
          <Select {...form.register('seriesId')}>
            <option value="">Choose…</option>
            {series.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Edition label" hint="e.g. 3.0 or Christmas" error={errors.editionLabel?.message}>
            <Input {...form.register('editionLabel')} />
          </Field>
          <Field label="Edition order" error={errors.editionSort?.message}>
            <Input inputMode="numeric" {...form.register('editionSort')} />
          </Field>
        </div>
        <Field
          label="Web address"
          hint={
            slugLocked
              ? 'Locked after publishing (links may already be shared).'
              : 'Leave empty to make one from the title.'
          }
          error={errors.slug?.message}
          className="sm:col-span-2"
        >
          <Input
            placeholder="sns-mainland-christmas-house-party"
            disabled={slugLocked}
            {...form.register('slug')}
          />
        </Field>
        <Field label="Theme" error={errors.theme?.message}>
          <Input placeholder="Christmas House Party" {...form.register('theme')} />
        </Field>
        <Field label="Tagline" error={errors.tagline?.message}>
          <Input placeholder="Come hungry. Come thirsty. Come ready to vibe." {...form.register('tagline')} />
        </Field>
        <Field label="Description" error={errors.description?.message} className="sm:col-span-2">
          <Textarea rows={4} {...form.register('description')} />
        </Field>
      </Card>

      <Card className="grid gap-4 sm:grid-cols-3">
        <Field label="Starts (Lagos time)" error={errors.startsAt?.message}>
          <Input type="datetime-local" {...form.register('startsAt')} />
        </Field>
        <Field label="Ends (optional)" error={errors.endsAt?.message}>
          <Input type="datetime-local" {...form.register('endsAt')} />
        </Field>
        <Field label="Doors open (optional)" error={errors.doorsOpenAt?.message}>
          <Input type="datetime-local" {...form.register('doorsOpenAt')} />
        </Field>
      </Card>

      <Card className="grid gap-4 sm:grid-cols-2">
        <Field label="Venue" error={errors.venueId?.message}>
          <Select {...form.register('venueId')}>
            <option value="">Not set yet</option>
            {venues.data?.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.area ?? v.city})
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end">
          <Button variant="outline" size="sm" onClick={() => setAddingVenue((v) => !v)}>
            {addingVenue ? 'Close' : 'Add a venue'}
          </Button>
        </div>
        {addingVenue ? (
          <div className="sm:col-span-2">
            <VenueQuickAdd
              onCreated={async (venueId) => {
                await queryClient.invalidateQueries({ queryKey: ['admin', 'venues'] });
                form.setValue('venueId', venueId);
                setAddingVenue(false);
              }}
            />
          </div>
        ) : null}
        <Field label="Who sees the exact address?" error={errors.venueRevealMode?.message}>
          <Select {...form.register('venueRevealMode')}>
            <option value="AFTER_PURCHASE">Ticket holders only (on WhatsApp)</option>
            <option value="HOURS_BEFORE">Everyone, some hours before</option>
            <option value="PUBLIC">Everyone, now</option>
          </Select>
        </Field>
        {revealMode === 'HOURS_BEFORE' ? (
          <Field label="Hours before the start" error={errors.venueRevealHoursBefore?.message}>
            <Input inputMode="numeric" {...form.register('venueRevealHoursBefore')} />
          </Field>
        ) : null}
      </Card>

      <Card className="grid gap-4 sm:grid-cols-3">
        <Field label="Minimum age" hint="0 = no age limit" error={errors.minAge?.message}>
          <Input inputMode="numeric" {...form.register('minAge')} />
        </Field>
        <Field label="Max tickets per buyer" error={errors.maxTicketsPerBuyer?.message}>
          <Input inputMode="numeric" {...form.register('maxTicketsPerBuyer')} />
        </Field>
        <Field label="Dress code" error={errors.dressCode?.message}>
          <Input {...form.register('dressCode')} />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-3">
          <Checkbox id="waitlist" {...form.register('waitlistEnabled')} />
          <Label htmlFor="waitlist">Open a waitlist when tickets sell out</Label>
        </div>
      </Card>

      <div>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : event ? 'Save changes' : 'Create draft'}
        </Button>
      </div>
    </form>
  );
}

function VenueQuickAdd({ onCreated }: { onCreated: (venueId: string) => Promise<void> }) {
  const form = useForm<VenueFormValues, unknown, Parameters<typeof api.admin.venues.create>[0]>({
    resolver: zodResolver(venueForm),
    defaultValues: { name: '', address: '', area: '', mapUrl: '' },
  });
  const create = useMutation({ mutationFn: api.admin.venues.create });
  const { errors } = form.formState;
  return (
    <div className="grid gap-3 rounded-xl border border-brand-border p-4 sm:grid-cols-2">
      {create.isError ? (
        <Alert tone="danger" className="sm:col-span-2">
          {errorMessage(create.error)}
        </Alert>
      ) : null}
      <Field label="Venue name" error={errors.name?.message}>
        <Input {...form.register('name')} />
      </Field>
      <Field label="Area shown publicly" hint="e.g. Ikeja" error={errors.area?.message}>
        <Input {...form.register('area')} />
      </Field>
      <Field label="Full address (private)" error={errors.address?.message} className="sm:col-span-2">
        <Input {...form.register('address')} />
      </Field>
      <Field label="Map link (optional)" error={errors.mapUrl?.message} className="sm:col-span-2">
        <Input type="url" placeholder="https://maps.google.com/…" {...form.register('mapUrl')} />
      </Field>
      <div>
        {/* Not a nested <form>: submitted by hand so it doesn't submit the event form. */}
        <Button
          size="sm"
          variant="secondary"
          disabled={create.isPending}
          onClick={form.handleSubmit(async (input) => {
            try {
              const venue = await create.mutateAsync(input);
              await onCreated(venue.id);
            } catch {
              // Shown above via create.isError.
            }
          })}
        >
          Save venue
        </Button>
      </div>
    </div>
  );
}
