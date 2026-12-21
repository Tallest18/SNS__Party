'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useStaffUser } from '@/components/admin/admin-shell';
import { StepUpCancelled, useStepUp } from '@/components/admin/step-up';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import {
  MIN_REASON_LENGTH,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  canOverride,
  canRefund,
  canResend,
} from '@/lib/orders';
import { formatLagosDateTime, formatNaira } from '@/lib/utils';
import type { AdminOrderDetail } from '@/types/api';

export default function AdminOrderPage() {
  const { id } = useParams<{ id: string }>();
  const order = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => api.admin.orders.get(id) });

  if (order.isPending) return <p role="status">Loading…</p>;
  if (order.isError) return <Alert tone="danger">{errorMessage(order.error)}</Alert>;
  return <OrderDetail order={order.data} />;
}

function OrderDetail({ order }: { order: AdminOrderDetail }) {
  const user = useStaffUser();
  const queryClient = useQueryClient();
  const { run, prompt } = useStepUp();
  const [action, setAction] = useState<'refund' | 'override' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'order', order.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] }),
    ]);

  async function perform(kind: 'resend' | 'refund' | 'override') {
    setMessage(null);
    if (kind !== 'resend' && reason.trim().length < MIN_REASON_LENGTH) {
      setMessage({ tone: 'danger', text: `Write a reason (at least ${MIN_REASON_LENGTH} characters).` });
      return;
    }
    setBusy(true);
    try {
      if (kind === 'resend') {
        await api.admin.orders.resend(order.id);
        setMessage({ tone: 'success', text: 'Tickets queued to send again on WhatsApp/email.' });
      } else if (kind === 'refund') {
        await run(() => api.admin.orders.refund(order.id, reason.trim()));
        setMessage({ tone: 'success', text: 'Refund started. The tickets no longer work.' });
      } else {
        await run(() => api.admin.orders.override(order.id, reason.trim()));
        setMessage({
          tone: 'success',
          text: 'Marked as paid. Tickets issued and sent; the host was alerted.',
        });
      }
      setAction(null);
      setReason('');
      await refresh();
    } catch (error) {
      if (!(error instanceof StepUpCancelled)) setMessage({ tone: 'danger', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/orders" className="text-sm text-brand-blue hover:underline">
          ← All orders
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl text-brand-white">{order.reference}</h1>
          <Badge tone={ORDER_STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
          {order.isComp ? <Badge>Comp</Badge> : null}
        </div>
        <p>
          {order.event.title} · {formatLagosDateTime(order.event.startsAt)}
        </p>
      </div>

      {order.flaggedReason ? (
        <Alert tone="danger">
          <strong>Flagged:</strong> {order.flaggedReason}
          {order.flaggedAt ? ` (${formatLagosDateTime(order.flaggedAt)})` : ''}
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-bold text-brand-white">Buyer</h2>
          <p>{order.buyerName}</p>
          <p>{order.buyerPhone}</p>
          {order.buyerEmail ? <p>{order.buyerEmail}</p> : null}
          {order.compReason ? <p className="mt-2 text-sm">Comp reason: {order.compReason}</p> : null}
          <p className="mt-2 text-sm">Created {formatLagosDateTime(order.createdAt)}</p>
          {order.paidAt ? <p className="text-sm">Paid {formatLagosDateTime(order.paidAt)}</p> : null}
        </Card>
        <Card>
          <h2 className="font-bold text-brand-white">Money</h2>
          <dl className="mt-1 flex flex-col gap-1 text-sm">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between gap-3">
                <dt>
                  {item.quantity} × {item.tierName}
                </dt>
                <dd className="tabular-nums">{formatNaira(item.totalKobo)}</dd>
              </div>
            ))}
            {order.discountKobo > 0 ? (
              <div className="flex justify-between gap-3">
                <dt>Discount{order.promoCode ? ` (${order.promoCode})` : ''}</dt>
                <dd className="tabular-nums">−{formatNaira(order.discountKobo)}</dd>
              </div>
            ) : null}
            {order.feeKobo > 0 ? (
              <div className="flex justify-between gap-3">
                <dt>Fee paid by buyer</dt>
                <dd className="tabular-nums">{formatNaira(order.feeKobo)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-brand-border pt-1 font-bold text-brand-white">
              <dt>Total charged</dt>
              <dd className="tabular-nums">{formatNaira(order.totalKobo)}</dd>
            </div>
            {order.processorFeeKobo !== null ? (
              <div className="flex justify-between gap-3">
                <dt>Paystack fee (from payout)</dt>
                <dd className="tabular-nums">{formatNaira(order.processorFeeKobo)}</dd>
              </div>
            ) : null}
          </dl>
        </Card>
      </div>

      <section aria-labelledby="tickets-heading">
        <h2 id="tickets-heading" className="text-xl font-bold text-brand-white">
          Tickets ({order.tickets.length})
        </h2>
        {order.tickets.length === 0 ? (
          <p className="mt-2 text-sm">No tickets: they are only issued once Paystack confirms the payment.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {order.tickets.map((t) => (
              <li key={t.id}>
                <Card className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                  <span>
                    <span className="font-semibold text-brand-white">{t.holderName}</span>{' '}
                    {t.holderPhone ?? ''} · {t.tierName}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono">{t.code}</span>
                    <Badge
                      tone={
                        t.status === 'VALID' ? 'success' : t.status === 'CHECKED_IN' ? 'neutral' : 'danger'
                      }
                    >
                      {t.status === 'CHECKED_IN' ? 'Used' : t.status.toLowerCase()}
                    </Badge>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="payments-heading">
        <h2 id="payments-heading" className="text-xl font-bold text-brand-white">
          Payments &amp; refunds
        </h2>
        <ul className="mt-2 flex flex-col gap-2 text-sm">
          {order.payments.map((p) => (
            <li key={p.id}>
              <Card className="p-3">
                {p.provider.replace('_', ' ').toLowerCase()} · {p.status.toLowerCase()} ·{' '}
                {formatNaira(p.amountKobo)}
                {p.channel ? ` · ${p.channel}` : ''}
                {p.paidAt ? ` · ${formatLagosDateTime(p.paidAt)}` : ''}
                {p.overrideReason ? <span className="block">Override reason: {p.overrideReason}</span> : null}
              </Card>
            </li>
          ))}
          {order.refunds.map((r) => (
            <li key={r.id}>
              <Card className="p-3">
                Refund · {r.status.toLowerCase()} · {formatNaira(r.amountKobo)} ·{' '}
                {formatLagosDateTime(r.createdAt)}
                {r.reason ? <span className="block">Reason: {r.reason}</span> : null}
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="actions-heading" className="flex flex-col gap-3">
        <h2 id="actions-heading" className="text-xl font-bold text-brand-white">
          Actions
        </h2>
        <div className="flex flex-wrap gap-2">
          {canResend(order, user.permissions) ? (
            <Button variant="outline" onClick={() => void perform('resend')} disabled={busy}>
              Resend tickets
            </Button>
          ) : null}
          {canRefund(order, user.permissions) ? (
            <Button
              variant="danger"
              onClick={() => setAction(action === 'refund' ? null : 'refund')}
              disabled={busy}
            >
              {order.isComp ? 'Cancel comp tickets' : 'Refund in full'}
            </Button>
          ) : null}
          {canOverride(order, user.permissions) ? (
            <Button
              variant="danger"
              onClick={() => setAction(action === 'override' ? null : 'override')}
              disabled={busy}
            >
              Manual payment override (Owner)
            </Button>
          ) : null}
        </div>

        {action ? (
          <Card className="flex flex-col gap-3">
            {action === 'refund' ? (
              <p className="text-sm">
                {order.isComp
                  ? 'The free tickets stop working at once and the seats go back on sale.'
                  : `Paystack refunds ${formatNaira(order.totalKobo)} to the buyer. The tickets stop working at once and the seats go back on sale.`}{' '}
                You&apos;ll need your 2FA code.
              </p>
            ) : (
              <p className="text-sm">
                Only use this when the money <strong>really reached the SNS account</strong> (check your bank
                app first), e.g. a bank transfer. Tickets will be issued and sent. This is recorded in the
                audit log and the host gets a WhatsApp alert. You&apos;ll need your 2FA code.
              </p>
            )}
            <Field label="Reason (required)" hint="Who asked, and what you checked.">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            </Field>
            <div className="flex gap-2">
              <Button variant="danger" onClick={() => void perform(action)} disabled={busy}>
                {busy ? 'Working…' : action === 'refund' ? 'Confirm refund' : 'Confirm override'}
              </Button>
              <Button variant="ghost" onClick={() => setAction(null)} disabled={busy}>
                Cancel
              </Button>
            </div>
          </Card>
        ) : null}

        {prompt}
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      </section>
    </div>
  );
}
