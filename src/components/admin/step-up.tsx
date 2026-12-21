'use client';

/**
 * 2FA step-up for sensitive actions (refunds, payment overrides). The API refuses them with
 * STEP_UP_REQUIRED unless the session confirmed a 2FA code in the last 5 minutes; this asks for the
 * code, then retries the action once. The API is the real check; this is only the prompt.
 */
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';

export class StepUpCancelled extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'StepUpCancelled';
  }
}

interface Pending {
  resolve: () => void;
  reject: (error: Error) => void;
}

export function useStepUp(): { run: <T>(action: () => Promise<T>) => Promise<T>; prompt: ReactNode } {
  const [pending, setPending] = useState<Pending | null>(null);

  async function run<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'STEP_UP_REQUIRED')) throw error;
      await new Promise<void>((resolve, reject) => setPending({ resolve, reject }));
      return action();
    }
  }

  const prompt = pending ? (
    <StepUpPrompt
      onConfirmed={() => {
        pending.resolve();
        setPending(null);
      }}
      onCancel={() => {
        pending.reject(new StepUpCancelled());
        setPending(null);
      }}
    />
  ) : null;

  return { run, prompt };
}

function StepUpPrompt({ onConfirmed, onCancel }: { onConfirmed: () => void; onCancel: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.auth.stepUp(code);
      onConfirmed();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Card className="border-brand-warning/60">
      <form onSubmit={confirm} noValidate className="flex flex-col gap-3">
        <h3 className="font-bold text-brand-white">Confirm it&apos;s you</h3>
        <p className="text-sm">This action needs a fresh code from your authenticator app.</p>
        <Field label="6-digit code">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
          />
        </Field>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Confirm'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
