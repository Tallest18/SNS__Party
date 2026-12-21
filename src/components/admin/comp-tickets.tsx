'use client';

/**
 * Free (comp) tickets for DJs, partners and guest list. Capped per event, audited, reported
 * separately from sales, and the host gets a WhatsApp alert for each batch.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { MIN_REASON_LENGTH } from '@/lib/orders';
import { emailField, personNameField, phoneField } from '@/lib/validators';
import type { AdminEvent } from '@/types/api';

export function CompTickets({ event, onIssued }: { event: AdminEvent; onIssued: () => void }) {
  const tiers = event.tiers.filter((t) => t.isActive);
  const [open, setOpen] = useState(false);
  const [tierId, setTierId] = useState(tiers[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const left = Math.max(0, event.compTicketLimit - event.stats.compTickets);

  async function issue(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const checks = [
      personNameField.safeParse(name),
      phoneField.safeParse(phone),
      ...(email.trim() ? [emailField.safeParse(email)] : []),
    ];
    const failed = checks.find((c) => !c.success);
    if (failed && !failed.success) {
      setMessage({ tone: 'danger', text: failed.error.issues[0]?.message ?? 'Check the details' });
      return;
    }
    if (reason.trim().length < MIN_REASON_LENGTH) {
      setMessage({ tone: 'danger', text: `Write a reason (at least ${MIN_REASON_LENGTH} characters).` });
      return;
    }
    setBusy(true);
    try {
      const order = await api.admin.orders.comp({
        eventId: event.id,
        tierId,
        quantity,
        name: name.trim(),
        phone,
        ...(email.trim() ? { email: email.trim() } : {}),
        reason: reason.trim(),
      });
      setMessage({
        tone: 'success',
        text: `${order.tickets.length} free ticket${order.tickets.length === 1 ? '' : 's'} sent to ${order.buyerName} on WhatsApp.`,
      });
      setName('');
      setPhone('');
      setEmail('');
      setReason('');
      setQuantity(1);
      onIssued();
    } catch (error) {
      setMessage({ tone: 'danger', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="comp-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="comp-heading" className="text-2xl font-bold text-brand-white">
            Free (comp) tickets
          </h2>
          <p className="text-sm">
            {event.stats.compTickets} of {event.compTicketLimit} used · {left} left. Counted separately from
            sales.
          </p>
        </div>
        {tiers.length > 0 && left > 0 ? (
          <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : 'Issue free tickets'}
          </Button>
        ) : null}
      </div>

      {open ? (
        <Card>
          <form onSubmit={issue} noValidate className="grid gap-3 sm:grid-cols-2">
            <Field label="Ticket type">
              <Select value={tierId} onChange={(e) => setTierId(e.target.value)}>
                {tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.remaining} left)
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="How many">
              <Input
                type="number"
                min={1}
                max={Math.min(10, left)}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              />
            </Field>
            <Field label="Guest's full name">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </Field>
            <Field label="Guest's WhatsApp number">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" maxLength={32} />
            </Field>
            <Field label="Email (optional)">
              <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
            </Field>
            <Field label="Reason (required)" hint="e.g. Resident DJ + 1, sponsor guest list">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy}>
                {busy ? 'Issuing…' : `Issue ${quantity} free ticket${quantity === 1 ? '' : 's'}`}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
    </section>
  );
}
