'use client';

/**
 * "Is this ticket real?" Before buying a ticket from someone, check its code here. Shows only
 * valid / used / invalid and the party name: never who holds it.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosClock, formatLagosDate } from '@/lib/utils';
import type { TicketVerification } from '@/types/api';

export function VerifyForm() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<TicketVerification | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function check(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 10) {
      setError('Ticket codes have 10 letters and numbers, like K7M4Q-2XD9P.');
      return;
    }
    setBusy(true);
    try {
      setResult(await api.public.verifyTicket(cleaned));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <form onSubmit={check} noValidate className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <Field label="Ticket code" className="flex-1" hint="Printed under the QR, e.g. K7M4Q-2XD9P">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoComplete="off"
            maxLength={20}
          />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy ? 'Checking…' : 'Check ticket'}
        </Button>
      </form>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {result ? (
        result.result === 'VALID' && result.event ? (
          <Alert tone="success">
            <strong>Valid ticket</strong> for {result.event.title} ({formatLagosDate(result.event.startsAt)},{' '}
            {formatLagosClock(result.event.startsAt)}). It hasn&apos;t been used. Remember: only the person
            named on it can get in, so ask the seller to <strong>transfer</strong> it to your WhatsApp from My
            tickets instead of sending a screenshot.
          </Alert>
        ) : result.result === 'USED' ? (
          <Alert tone="danger">
            <strong>Already used.</strong> This ticket has been scanned at the door. Don&apos;t pay for it.
          </Alert>
        ) : (
          <Alert tone="danger">
            <strong>Not a valid ticket.</strong> The code is wrong, or the ticket was cancelled, refunded or
            transferred. Don&apos;t pay for it.
          </Alert>
        )
      ) : null}
    </Card>
  );
}
