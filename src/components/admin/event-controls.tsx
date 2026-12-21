'use client';

/** Publish / status buttons and the sales kill switch (Section 3A.5) for one event. */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { pauseSalesForm } from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime } from '@/lib/utils';
import type { AdminEvent, EventStatus } from '@/types/api';
import { STATUS_ACTIONS, STATUS_LABEL, STATUS_TONE } from './event-status';

export function EventControls({
  event,
  onChanged,
}: {
  event: AdminEvent;
  onChanged: () => Promise<unknown>;
}) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    setBusy(true);
    try {
      await action();
      await onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function changeStatus(to: EventStatus, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    void run(() => api.admin.events.setStatus(event.id, to));
  }

  function pause() {
    const parsed = pauseSalesForm.safeParse({ reason });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Give a short reason');
      return;
    }
    void run(async () => {
      await api.admin.events.pauseSales(event.id, parsed.data.reason);
      setReason('');
    });
  }

  async function remove() {
    if (!window.confirm('Delete this draft for good?')) return;
    setBusy(true);
    try {
      await api.admin.events.remove(event.id);
      router.replace('/admin/events');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const live = event.status === 'PUBLISHED' || event.status === 'SOLD_OUT';

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={STATUS_TONE[event.status]}>{STATUS_LABEL[event.status]}</Badge>
        {event.status !== 'DRAFT' ? (
          <ButtonLink href={`/e/${event.slug}`} variant="ghost" size="sm" target="_blank">
            View on site ↗
          </ButtonLink>
        ) : null}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="flex flex-wrap gap-2">
        {STATUS_ACTIONS[event.status].map((action) => (
          <Button
            key={action.to}
            size="sm"
            variant={action.to === 'PUBLISHED' ? 'primary' : action.to === 'CANCELLED' ? 'danger' : 'outline'}
            disabled={busy}
            onClick={() => changeStatus(action.to, action.confirm)}
          >
            {action.label}
          </Button>
        ))}
        {event.status === 'DRAFT' ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={remove}>
            Delete draft
          </Button>
        ) : null}
      </div>

      {live ? (
        <div className="rounded-xl border border-brand-danger/40 p-4">
          <h3 className="font-bold text-brand-white">Emergency: pause all sales</h3>
          {event.salesPaused ? (
            <div className="mt-2 flex flex-col gap-3">
              <Alert tone="warning">
                Sales paused {event.salesPausedAt ? formatLagosDateTime(event.salesPausedAt) : ''}. Reason:{' '}
                {event.salesPausedReason}
              </Alert>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => run(() => api.admin.events.resumeSales(event.id))}
                >
                  Resume sales
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-3">
              <p className="text-sm">
                Stops every ticket sale for this event at once (for example if something looks wrong). You get
                a WhatsApp alert and it is logged.
              </p>
              <Field label="Reason">
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. checking a payment issue"
                />
              </Field>
              <div>
                <Button variant="danger" size="sm" disabled={busy} onClick={pause}>
                  Pause sales now
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Card>
  );
}
