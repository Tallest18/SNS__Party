'use client';

/**
 * My tickets (signed-in attendee). The QR here changes every 30 seconds, so a screenshot shared on
 * WhatsApp stops working quickly. Transfers move the ticket to a friend and kill the old QR/link.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { InviteFriends } from '@/components/account/invite-friends';
import { ShareCardPanel } from '@/components/tickets/share-card-panel';
import { TicketCard } from '@/components/tickets/ticket-card';
import { Button, ButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { transferForm } from '@/lib/validators';
import type { TicketView } from '@/types/api';

export function MyTickets() {
  return (
    <div className="flex flex-col gap-6">
      <TicketList />
      <InviteFriends />
    </div>
  );
}

function TicketList() {
  const tickets = useQuery({ queryKey: ['my-tickets'], queryFn: api.me.tickets.list });
  if (tickets.isPending) return <p role="status">Loading your tickets…</p>;
  if (tickets.isError) return <Alert tone="danger">{errorMessage(tickets.error)}</Alert>;
  if (tickets.data.length === 0) {
    return (
      <Card className="flex flex-col gap-3">
        <p>No tickets on this number yet.</p>
        <ButtonLink href="/events" className="self-start">
          See upcoming parties
        </ButtonLink>
      </Card>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {tickets.data.map((ticket) => (
        <li key={ticket.id}>
          <MyTicket ticket={ticket} />
        </li>
      ))}
    </ul>
  );
}

function MyTicket({ ticket }: { ticket: TicketView }) {
  const [showQr, setShowQr] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Read the clock once when the card mounts; the API re-checks the cut-off on transfer anyway.
  const [now] = useState(() => Date.now());
  const active = ticket.status === 'VALID' && !ticket.event.past;
  const canTransfer = active && now < new Date(ticket.transferableUntil).getTime();

  const qr = useQuery({
    queryKey: ['my-ticket-qr', ticket.id],
    queryFn: () => api.me.tickets.rotatingQr(ticket.id),
    enabled: showQr && active,
    // A little before each 30-second step, so the code on screen is always current.
    refetchInterval: 25_000,
    refetchIntervalInBackground: false,
    staleTime: 0,
  });

  const resend = useMutation({
    mutationFn: () => api.me.tickets.resend(ticket.id),
    onSuccess: () => setNotice('Sent to your WhatsApp again.'),
    onError: (error) => setNotice(errorMessage(error)),
  });

  return (
    <div className="flex flex-col gap-3">
      <TicketCard
        ticket={ticket}
        qrToken={showQr ? (qr.data?.qrToken ?? null) : null}
        qrNote={showQr ? 'This code refreshes every 30 seconds. Screenshots stop working.' : undefined}
        actions={
          active ? (
            <>
              <Button size="sm" onClick={() => setShowQr((v) => !v)}>
                {showQr ? 'Hide QR' : 'Show QR'}
              </Button>
              {ticket.shareKey ? (
                <Button size="sm" variant="secondary" onClick={() => setSharing((v) => !v)}>
                  {sharing ? 'Hide share card' : 'Share card'}
                </Button>
              ) : null}
              {canTransfer ? (
                <Button size="sm" variant="outline" onClick={() => setTransferring((v) => !v)}>
                  Transfer
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => resend.mutate()} disabled={resend.isPending}>
                Resend to WhatsApp
              </Button>
            </>
          ) : undefined
        }
      />
      {showQr && qr.isError ? <Alert tone="danger">{errorMessage(qr.error)}</Alert> : null}
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      {sharing && active && ticket.shareKey ? (
        <ShareCardPanel ticketId={ticket.id} shareKey={ticket.shareKey} eventSlug={ticket.event.slug} />
      ) : null}
      {transferring ? <TransferForm ticket={ticket} onDone={() => setTransferring(false)} /> : null}
    </div>
  );
}

function TransferForm({ ticket, onDone }: { ticket: TicketView; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; form?: string }>({});

  const transfer = useMutation({
    mutationFn: (to: { name: string; phone: string }) => api.me.tickets.transfer(ticket.id, to),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-tickets'] });
      onDone();
    },
    onError: (error) => setErrors({ form: errorMessage(error) }),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = transferForm.safeParse({ name, phone });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] === 'phone' ? 'phone' : 'name';
        next[field] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    // Two taps on purpose: a transfer can't be undone.
    if (!confirming) {
      setConfirming(true);
      return;
    }
    transfer.mutate(parsed.data);
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <h3 className="text-lg font-bold text-brand-white">Transfer this {ticket.tier.name} ticket</h3>
        <p className="text-sm">
          Your friend gets their own QR on WhatsApp.{' '}
          <strong>Your QR and ticket link stop working straight away</strong>, and this can&apos;t be undone.
          Their name must match their ID at the door.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Friend's full name" error={errors.name}>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setConfirming(false);
              }}
              maxLength={80}
            />
          </Field>
          <Field label="Friend's WhatsApp number" error={errors.phone}>
            <Input
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setConfirming(false);
              }}
              type="tel"
              inputMode="tel"
              maxLength={32}
            />
          </Field>
        </div>
        {errors.form ? <Alert tone="danger">{errors.form}</Alert> : null}
        {confirming ? (
          <Alert tone="warning">Tap “Yes, transfer it” to send this ticket to {name.trim()}.</Alert>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant={confirming ? 'danger' : 'primary'} disabled={transfer.isPending}>
            {transfer.isPending ? 'Transferring…' : confirming ? 'Yes, transfer it' : 'Continue'}
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
