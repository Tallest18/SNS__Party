'use client';

/** One broadcast: check who gets it and how it looks, send a test, then send, schedule or cancel. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { StepUpCancelled, useStepUp } from '@/components/admin/step-up';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import {
  BROADCAST_STATUS_LABEL,
  BROADCAST_STATUS_TONE,
  CHANNEL_LABEL,
  people,
  percent,
} from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime, fromLagosInputValue } from '@/lib/utils';
import type { BroadcastDetail as Broadcast, MarketingChannel } from '@/types/api';
import { BroadcastForm } from './broadcast-form';

export function BroadcastDetail({ id }: { id: string }) {
  const broadcast = useQuery({
    queryKey: ['admin', 'broadcast', id],
    queryFn: () => api.admin.broadcasts.get(id),
    refetchInterval: (query) => (query.state.data?.status === 'SENDING' ? 3_000 : false),
  });
  if (broadcast.isPending) return <p role="status">Loading…</p>;
  if (broadcast.isError) return <Alert tone="danger">{errorMessage(broadcast.error)}</Alert>;
  return <View broadcast={broadcast.data} />;
}

function View({ broadcast }: { broadcast: Broadcast }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  const update = async (next: Broadcast) => {
    queryClient.setQueryData(['admin', 'broadcast', broadcast.id], next);
    await queryClient.invalidateQueries({ queryKey: ['admin', 'broadcasts'] });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/admin/broadcasts" className="text-sm text-brand-blue hover:underline">
          ← Broadcasts
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold text-brand-white">{broadcast.name}</h1>
          <Badge tone={BROADCAST_STATUS_TONE[broadcast.status]}>
            {BROADCAST_STATUS_LABEL[broadcast.status]}
          </Badge>
        </div>
        <p className="text-sm">
          To <strong className="text-brand-white">{broadcast.segment?.name ?? 'a deleted segment'}</strong> ·{' '}
          {broadcast.channels.map((c) => CHANNEL_LABEL[c]).join(', then ')}
          {broadcast.event ? ` · about ${broadcast.event.title}` : ''}
          {broadcast.scheduledAt && broadcast.status === 'SCHEDULED'
            ? ` · goes out ${formatLagosDateTime(broadcast.scheduledAt)}`
            : ''}
          {broadcast.startedAt ? ` · started ${formatLagosDateTime(broadcast.startedAt)}` : ''}
        </p>
      </div>

      {editing ? (
        <BroadcastForm
          broadcast={broadcast}
          onCancel={() => setEditing(false)}
          onSave={async (input) => {
            await update(await api.admin.broadcasts.update(broadcast.id, input));
            toast('Saved');
            setEditing(false);
          }}
        />
      ) : null}

      {broadcast.stats.people > 0 ? <Results broadcast={broadcast} /> : null}

      <section aria-labelledby="preview-heading" className="flex flex-col gap-3">
        <h2 id="preview-heading" className="text-xl font-bold text-brand-white">
          How it looks (for a guest called Ada)
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {broadcast.previews.map((preview) => (
            <Card key={preview.channel} className="flex flex-col gap-2">
              <span className="flex items-center justify-between gap-2">
                <Badge tone="blue">{CHANNEL_LABEL[preview.channel]}</Badge>
                {preview.smsParts ? (
                  <span className="text-xs">
                    {preview.smsParts} SMS per person{preview.smsParts > 2 ? ' (long: costs more)' : ''}
                  </span>
                ) : null}
              </span>
              {preview.subject ? (
                <p className="font-semibold text-brand-white">Subject: {preview.subject}</p>
              ) : null}
              <p className="whitespace-pre-wrap break-words rounded-xl bg-brand-surface-raised p-4 text-sm text-brand-white">
                {preview.text}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {broadcast.status === 'DRAFT' ? (
        <>
          <TestSend broadcast={broadcast} />
          <SendPanel broadcast={broadcast} onSent={update} onEdit={() => setEditing(true)} />
        </>
      ) : null}
      {broadcast.status === 'SCHEDULED' || broadcast.status === 'SENDING' ? (
        <CancelPanel broadcast={broadcast} onCancelled={update} />
      ) : null}
    </div>
  );
}

function Results({ broadcast }: { broadcast: Broadcast }) {
  const { stats } = broadcast;
  const rows: [string, number, string][] = [
    ['Sent', stats.sent, percent(stats.sent, stats.people)],
    ['Delivered', stats.delivered, percent(stats.delivered, stats.sent)],
    ['Read', stats.read, percent(stats.read, stats.sent)],
    ['Clicked', stats.clicked, percent(stats.clicked, stats.sent)],
    ['Failed', stats.failed, percent(stats.failed, stats.people)],
  ];
  return (
    <section aria-labelledby="results-heading" className="flex flex-col gap-3">
      <h2 id="results-heading" className="text-xl font-bold text-brand-white">
        Results
      </h2>
      {broadcast.status === 'SENDING' ? (
        <div>
          <progress
            className="h-2 w-full accent-[var(--brand-pink-deep)]"
            max={stats.people}
            value={stats.people - stats.queued}
            aria-label="Messages sent so far"
          />
          <p className="text-sm" role="status">
            {stats.people - stats.queued} of {people(stats.people)}
          </p>
        </div>
      ) : null}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {rows.map(([label, count, share]) => (
          <Card key={label} className="p-4">
            <dt className="text-sm">{label}</dt>
            <dd className="text-2xl font-bold text-brand-white">{count}</dd>
            <dd className="text-sm">{share}</dd>
          </Card>
        ))}
      </dl>
      <p className="text-xs">
        &ldquo;Read&rdquo; is only known for people with WhatsApp read receipts on, and for emails that load
        pictures.
      </p>
      {broadcast.failures.length > 0 ? (
        <ul className="list-inside list-disc text-sm">
          {broadcast.failures.map((failure) => (
            <li key={failure.reason}>
              {people(failure.people)}: {failure.reason}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function TestSend({ broadcast }: { broadcast: Broadcast }) {
  const toast = useToast();
  const [channel, setChannel] = useState<MarketingChannel>(broadcast.channels[0] ?? 'WHATSAPP');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.admin.broadcasts.test(broadcast.id, channel, to.trim());
      toast('Test sent');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={send} noValidate className="flex flex-col gap-4">
        <h2 className="text-xl font-bold text-brand-white">1. Send yourself a test</h2>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
          <Field label="Channel">
            <Select value={channel} onChange={(e) => setChannel(e.target.value as MarketingChannel)}>
              {broadcast.channels.map((c) => (
                <option key={c} value={c}>
                  {CHANNEL_LABEL[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={channel === 'EMAIL' ? 'Your email' : 'Your number'}>
            <Input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              type={channel === 'EMAIL' ? 'email' : 'tel'}
              placeholder={channel === 'EMAIL' ? 'you@example.com' : '0803 123 4567'}
            />
          </Field>
          <Button type="submit" variant="outline" disabled={busy || !to.trim()}>
            {busy ? 'Sending…' : 'Send test'}
          </Button>
        </div>
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </form>
    </Card>
  );
}

function SendPanel({
  broadcast,
  onSent,
  onEdit,
}: {
  broadcast: Broadcast;
  onSent: (next: Broadcast) => Promise<void>;
  onEdit: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { run, prompt } = useStepUp();
  const [later, setLater] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { audience, problems } = broadcast;

  async function send() {
    let scheduledAt: string | undefined;
    if (later) {
      try {
        scheduledAt = fromLagosInputValue(later) ?? undefined;
      } catch {
        setError('Choose a date and time');
        return;
      }
    }
    const when = scheduledAt ? `on ${formatLagosDateTime(scheduledAt)}` : 'now';
    if (!window.confirm(`Send to ${people(audience.total)} ${when}?`)) return;
    setBusy(true);
    setError(null);
    try {
      const next = await run(() => api.admin.broadcasts.send(broadcast.id, scheduledAt));
      toast(scheduledAt ? 'Scheduled' : 'On its way');
      await onSent(next);
    } catch (failure) {
      if (!(failure instanceof StepUpCancelled)) setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this draft?')) return;
    setBusy(true);
    try {
      await api.admin.broadcasts.remove(broadcast.id);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'broadcasts'] });
      toast('Draft deleted');
      router.push('/admin/broadcasts');
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">2. Send it</h2>
        <p className="text-sm">
          <strong className="text-brand-white">{people(audience.total)}</strong> will get it: WhatsApp{' '}
          {audience.whatsapp}, email {audience.email}, SMS {audience.sms}.
          {audience.notReachable > 0
            ? ` ${people(audience.notReachable)} in this segment didn't agree to these channels, so they won't.`
            : ''}
        </p>
      </div>
      {problems.length > 0 ? (
        <Alert tone="warning">
          <p className="font-semibold">Before it can go out:</p>
          <ul className="list-inside list-disc">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Alert>
      ) : (
        <Field label="Send later (optional, Lagos time)" hint="Leave empty to send now" className="max-w-xs">
          <Input type="datetime-local" value={later} onChange={(e) => setLater(e.target.value)} />
        </Field>
      )}
      {prompt}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || problems.length > 0} onClick={() => void send()}>
          {busy ? 'Working…' : later ? 'Schedule' : 'Send now'}
        </Button>
        <Button variant="outline" disabled={busy} onClick={onEdit}>
          Change
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => void remove()}>
          Delete draft
        </Button>
      </div>
      <p className="text-xs">Sending needs your 2FA code and the host gets an alert.</p>
    </Card>
  );
}

function CancelPanel({
  broadcast,
  onCancelled,
}: {
  broadcast: Broadcast;
  onCancelled: (next: Broadcast) => Promise<void>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (!window.confirm('Stop this broadcast? Messages already sent cannot be taken back.')) return;
    setBusy(true);
    setError(null);
    try {
      await onCancelled(await api.admin.broadcasts.cancel(broadcast.id));
      toast('Broadcast stopped');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button variant="danger" disabled={busy} onClick={() => void cancel()}>
          {broadcast.status === 'SENDING' ? 'Stop sending' : 'Cancel broadcast'}
        </Button>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}
