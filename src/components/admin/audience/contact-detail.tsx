'use client';

/**
 * One person: what they bought, where they came, what they agreed to. Staff can add tags and notes
 * and can switch marketing OFF for someone who asks; only the person can switch it on.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useStaffUser } from '@/components/admin/admin-shell';
import { Button, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { CHANNEL_KEY, CHANNEL_LABEL, CHANNELS, parseTags, SOURCE_LABEL } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { ORDER_STATUS_LABEL } from '@/lib/orders';
import { formatLagosDate, formatLagosDateTime, formatNaira } from '@/lib/utils';
import type { AudienceProfile, MarketingChannel } from '@/types/api';
import { Points } from './points';

export function ContactDetail({ id }: { id: string }) {
  const contact = useQuery({
    queryKey: ['admin', 'contact', id],
    queryFn: () => api.admin.audience.get(id),
  });
  if (contact.isPending) return <p role="status">Loading…</p>;
  if (contact.isError) return <Alert tone="danger">{errorMessage(contact.error)}</Alert>;
  return <Profile contact={contact.data} />;
}

function Profile({ contact }: { contact: AudienceProfile }) {
  const user = useStaffUser();
  const canWrite = user.permissions.includes('audience:write');
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/admin/audience" className="text-sm text-brand-blue hover:underline">
          ← Audience
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold text-brand-white">{contact.name}</h1>
          {contact.loyalty?.tier ? <Badge tone="pink">{contact.loyalty.tier}</Badge> : null}
          {contact.flaggedReason ? <Badge tone="danger">{contact.flaggedReason}</Badge> : null}
        </div>
        <p className="text-sm">
          {SOURCE_LABEL[contact.source]} · added {formatLagosDate(contact.createdAt)}
          {contact.instagramHandle ? ` · @${contact.instagramHandle}` : ''}
        </p>
        <Reach contact={contact} canReveal={user.permissions.includes('audience:export')} />
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ['Parties', contact.stats.partiesAttended],
          ['Tickets', contact.stats.tickets],
          ['Spent', formatNaira(contact.stats.spentKobo)],
          ['Friends brought', contact.stats.referrals],
          ['Points', contact.loyalty?.points ?? 0],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <dt className="text-sm">{label}</dt>
            <dd className="text-xl font-bold text-brand-white">{value}</dd>
          </Card>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        {canWrite ? <DetailsForm key={contact.id} contact={contact} /> : null}
        <Consent contact={contact} canWrite={canWrite} />
      </div>

      {user.permissions.includes('loyalty:manage') ? <Points contactId={contact.id} /> : null}

      <History contact={contact} />
    </div>
  );
}

function Reach({ contact, canReveal }: { contact: AudienceProfile; canReveal: boolean }) {
  const [full, setFull] = useState<Awaited<ReturnType<typeof api.admin.audience.reveal>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reveal() {
    setBusy(true);
    setError(null);
    try {
      setFull(await api.admin.audience.reveal(contact.id));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-brand-white">
        {[full?.phone ?? contact.phone, full?.email ?? contact.email].filter(Boolean).join(' · ') ||
          'No number or email'}
      </span>
      {full?.whatsappLink ? (
        <ExternalButtonLink size="sm" variant="whatsapp" href={full.whatsappLink}>
          Chat on WhatsApp
        </ExternalButtonLink>
      ) : canReveal && !full && (contact.phone || contact.email) ? (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void reveal()}>
          {busy ? 'Opening…' : 'Show full number'}
        </Button>
      ) : null}
      {!full && canReveal ? <span className="text-xs">Opening it is recorded.</span> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

function DetailsForm({ contact }: { contact: AudienceProfile }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [firstName, setFirstName] = useState(contact.firstName ?? '');
  const [lastName, setLastName] = useState(contact.lastName ?? '');
  const [instagram, setInstagram] = useState(contact.instagramHandle ?? '');
  const [tags, setTags] = useState(contact.tags.join(', '));
  const [notes, setNotes] = useState(contact.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    const parsedTags = parseTags(tags);
    if (!parsedTags) {
      setError('Tags are letters, numbers, spaces and dashes, separated by commas (20 at most).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await api.admin.audience.update(contact.id, {
        firstName: firstName.trim() || null,
        lastName: lastName.trim() || null,
        instagramHandle: instagram.trim() || null,
        tags: parsedTags,
        notes: notes.trim() || null,
      });
      queryClient.setQueryData(['admin', 'contact', contact.id], updated);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audience'] });
      toast('Saved');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <h2 className="text-xl font-bold text-brand-white">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={60} />
          </Field>
          <Field label="Last name">
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={60} />
          </Field>
        </div>
        <Field label="Instagram">
          <Input
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            maxLength={31}
            placeholder="@handle"
          />
        </Field>
        <Field label="Tags" hint="Separate with commas: vip, lekki crew">
          <Input value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
        <Field
          label="Notes"
          hint="Only write what you'd be happy for them to read: they can ask for a copy of their data."
        >
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </Field>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Consent({ contact, canWrite }: { contact: AudienceProfile; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['admin', 'contact', contact.id] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'deletion-requests'] });
      toast(done);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const stop = (channel: MarketingChannel) => {
    if (
      !window.confirm(`Stop ${CHANNEL_LABEL[channel]} news for ${contact.name}? Only they can turn it on.`)
    ) {
      return;
    }
    void run(() => api.admin.audience.optOut(contact.id, [channel]), 'They will not get news there again');
  };
  const recordDeletion = () => {
    if (!window.confirm(`Record that ${contact.name} asked for their data to be deleted?`)) return;
    void run(() => api.admin.audience.requestDeletion(contact.id), 'Request recorded');
  };

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">What they agreed to</h2>
        <p className="text-sm">Tickets and reminders always go out. This is about party news.</p>
      </div>
      <ul className="flex flex-col gap-2">
        {CHANNELS.map((channel) => {
          const on = contact.consent[CHANNEL_KEY[channel]];
          return (
            <li key={channel} className="flex items-center justify-between gap-3">
              <span className="text-brand-white">{CHANNEL_LABEL[channel]}</span>
              <span className="flex items-center gap-2">
                <Badge tone={on ? 'success' : 'neutral'}>{on ? 'Yes' : 'No'}</Badge>
                {on && canWrite ? (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => stop(channel)}>
                    Stop
                  </Button>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {contact.consentHistory.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand-white">Proof</summary>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {contact.consentHistory.map((record, index) => (
              <li key={index}>
                <strong className="text-brand-white">
                  {CHANNEL_LABEL[record.channel]}: {record.granted ? 'yes' : 'no'}
                </strong>{' '}
                · {formatLagosDateTime(record.createdAt)} · {record.source}
                {record.wording ? (
                  <span className="block text-xs">&ldquo;{record.wording}&rdquo;</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {contact.deletionRequest ? (
        <Alert tone="warning">
          Asked for their data to be deleted on {formatLagosDate(contact.deletionRequest.createdAt)}. Answer
          it in Audience → Privacy requests.
        </Alert>
      ) : canWrite ? (
        <div>
          <Button size="sm" variant="ghost" disabled={busy} onClick={recordDeletion}>
            They asked to be deleted…
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function History({ contact }: { contact: AudienceProfile }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold text-brand-white">Tickets</h2>
        {contact.tickets.length === 0 ? <p className="text-sm">None yet.</p> : null}
        <ul className="flex flex-col gap-2 text-sm">
          {contact.tickets.map((ticket) => (
            <li key={ticket.id}>
              <span className="text-brand-white">{ticket.event}</span> · {ticket.tier} ·{' '}
              {ticket.status === 'CHECKED_IN'
                ? `came ${ticket.checkedInAt ? formatLagosDate(ticket.checkedInAt) : ''}`
                : ticket.status === 'VALID'
                  ? formatLagosDate(ticket.startsAt)
                  : ticket.status.toLowerCase()}
            </li>
          ))}
        </ul>
        {contact.waitlist.length > 0 ? (
          <p className="text-sm">On the waitlist: {contact.waitlist.map((w) => w.event).join(', ')}</p>
        ) : null}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold text-brand-white">Orders</h2>
        {contact.orders.length === 0 ? <p className="text-sm">None yet.</p> : null}
        <ul className="flex flex-col gap-2 text-sm">
          {contact.orders.map((order) => (
            <li key={order.id}>
              <Link href={`/admin/orders/${order.id}`} className="font-mono text-brand-blue hover:underline">
                {order.reference}
              </Link>{' '}
              · {order.event} · {formatNaira(order.totalKobo)} · {ORDER_STATUS_LABEL[order.status]}
            </li>
          ))}
        </ul>
        <h3 className="mt-2 font-bold text-brand-white">Messages sent to them</h3>
        {contact.messages.length === 0 ? <p className="text-sm">None yet.</p> : null}
        <ul className="flex flex-col gap-2 text-sm">
          {contact.messages.map((message, index) => (
            <li key={index}>
              {formatLagosDateTime(message.createdAt)} · {CHANNEL_LABEL[message.channel]} ·{' '}
              {message.broadcast ?? message.purpose.toLowerCase().replace('_', ' ')} ·{' '}
              {message.status.toLowerCase()}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
