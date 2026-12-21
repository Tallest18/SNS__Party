'use client';

/** Create or change a draft broadcast: who gets it, what it says, on which channels. */
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { CHANNEL_LABEL, CHANNELS, ownPath } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { siteDomain } from '@/lib/site';
import type { BroadcastDetail, BroadcastInput, MarketingChannel } from '@/types/api';

type Errors = Partial<Record<'name' | 'segment' | 'template' | 'channels' | 'link', string>>;

export function BroadcastForm({
  broadcast,
  onSave,
  onCancel,
  onWriteMessage,
}: {
  broadcast?: BroadcastDetail;
  onSave: (input: BroadcastInput) => Promise<void>;
  onCancel: () => void;
  onWriteMessage?: () => void;
}) {
  const segments = useQuery({ queryKey: ['admin', 'segments'], queryFn: api.admin.segments.list });
  const templates = useQuery({
    queryKey: ['admin', 'message-templates'],
    queryFn: api.admin.messageTemplates.list,
  });
  const events = useQuery({ queryKey: ['admin', 'events'], queryFn: api.admin.events.list });

  const [name, setName] = useState(broadcast?.name ?? '');
  const [segmentId, setSegmentId] = useState(broadcast?.segment?.id ?? '');
  const [templateId, setTemplateId] = useState(broadcast?.template.id ?? '');
  const [eventId, setEventId] = useState(broadcast?.event?.id ?? '');
  const [link, setLink] = useState(broadcast?.linkPath ?? '');
  const [channels, setChannels] = useState<MarketingChannel[]>(broadcast?.channels ?? ['WHATSAPP']);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const failed = segments.error ?? templates.error ?? events.error;
  const upcoming = (events.data ?? []).filter((e) => e.status !== 'CANCELLED');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const path = link.trim() ? ownPath(link, siteDomain) : null;
    const next: Errors = {
      ...(name.trim().length < 3 ? { name: 'Give it a name (3+ characters). Guests never see it.' } : {}),
      ...(segmentId ? {} : { segment: 'Choose who gets it' }),
      ...(templateId ? {} : { template: 'Choose a message' }),
      ...(channels.length > 0 ? {} : { channels: 'Choose at least one channel' }),
      ...(link.trim() && !path ? { link: `Only pages on ${siteDomain}, like /events` } : {}),
    };
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    setFormError(null);
    try {
      await onSave({
        name: name.trim(),
        segmentId,
        templateId,
        channels,
        eventId: eventId || null,
        linkPath: path,
      });
    } catch (failure) {
      setFormError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <h2 className="text-xl font-bold text-brand-white">
          {broadcast ? 'Change this broadcast' : 'New broadcast'}
        </h2>
        {failed ? <Alert tone="danger">{errorMessage(failed)}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name (only you see it)" error={errors.name}>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="Christmas launch"
            />
          </Field>
          <Field label="Who gets it" error={errors.segment}>
            <Select value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
              <option value="">Choose a segment</option>
              {segments.data?.map((segment) => (
                <option key={segment.id} value={segment.id}>
                  {segment.name}
                  {segment.reach ? ` (${segment.reach.total})` : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Message"
            error={errors.template}
            hint={
              onWriteMessage ? (
                <button type="button" onClick={onWriteMessage} className="text-brand-blue hover:underline">
                  Write or change a message
                </button>
              ) : undefined
            }
          >
            <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">Choose a message</option>
              {templates.data?.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Party" hint="Fills in {{event}}, {{date}} and the link">
            <Select value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">No party</option>
              {upcoming.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Link to another page (optional)"
            error={errors.link}
            hint="Leave empty to link to the party"
          >
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="/gallery" />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold text-brand-white">Send on</legend>
            <div className="flex flex-wrap gap-4">
              {CHANNELS.map((channel) => (
                <label key={channel} className="flex min-h-11 items-center gap-2 text-sm">
                  <Checkbox
                    checked={channels.includes(channel)}
                    onChange={(e) =>
                      setChannels((current) =>
                        // Always in the order WhatsApp, email, SMS: the first one they agreed to is used.
                        CHANNELS.filter((c) => (c === channel ? e.target.checked : current.includes(c))),
                      )
                    }
                  />
                  {CHANNEL_LABEL[channel]}
                </label>
              ))}
            </div>
            <p className="text-xs text-brand-grey">
              With more than one, each person gets it on the first they agreed to.
            </p>
            {errors.channels ? (
              <p role="alert" className="text-sm text-brand-danger">
                {errors.channels}
              </p>
            ) : null}
          </fieldset>
        </div>
        {formError ? <Alert tone="danger">{formError}</Alert> : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : broadcast ? 'Save changes' : 'Save draft and preview'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
