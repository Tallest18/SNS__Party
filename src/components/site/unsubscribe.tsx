'use client';

/**
 * The page behind "Unsubscribe" in a message. The signed link is the proof, so there is nothing to
 * sign in to. It waits for one tap, because mail and chat apps open links by themselves to preview
 * them, and that must not unsubscribe anyone.
 */
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { CHANNEL_LABEL } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import type { MarketingChannel } from '@/types/api';

export function Unsubscribe({ token, channel }: { token: string; channel: MarketingChannel }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function stop() {
    setBusy(true);
    setError(null);
    try {
      await api.public.unsubscribe(token, channel);
      setDone(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      {done ? (
        <Alert tone="success">
          Done. You won&apos;t get SNS party news by {CHANNEL_LABEL[channel]} any more. Tickets you buy still
          reach you.
        </Alert>
      ) : (
        <>
          <p>
            Stop getting SNS party news by {CHANNEL_LABEL[channel]}? You&apos;ll still get your tickets and
            reminders for parties you booked.
          </p>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div>
            <Button onClick={() => void stop()} disabled={busy}>
              {busy ? 'Stopping…' : 'Unsubscribe'}
            </Button>
          </div>
        </>
      )}
      <p className="text-sm">
        To choose per channel or delete your data,{' '}
        <Link href="/account/privacy" className="text-brand-blue hover:underline">
          sign in to your account
        </Link>
        .
      </p>
    </Card>
  );
}
