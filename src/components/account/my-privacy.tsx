'use client';

/**
 * Messages & privacy (NDPA 2023): switch party news on or off per channel, and ask for all personal
 * data to be deleted. Ticket messages aren't marketing, so they aren't a switch here.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { CHANNEL_KEY, CHANNEL_LABEL, CHANNELS } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDate } from '@/lib/utils';
import type { MyPrivacy as Privacy } from '@/types/api';

const KEY = ['my-privacy'];

export function MyPrivacy() {
  const privacy = useQuery({ queryKey: KEY, queryFn: api.me.privacy.get });
  if (privacy.isPending) return <p role="status">Loading…</p>;
  if (privacy.isError) return <Alert tone="danger">{errorMessage(privacy.error)}</Alert>;
  return (
    <div className="flex flex-col gap-6">
      <NewsChoices privacy={privacy.data} />
      <DeleteMyData privacy={privacy.data} />
    </div>
  );
}

function useSave() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(action: () => Promise<Privacy>, done: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      queryClient.setQueryData(KEY, await action());
      toast(done);
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { save, busy, error };
}

function NewsChoices({ privacy }: { privacy: Privacy }) {
  const { save, busy, error } = useSave();
  const available = CHANNELS.filter((c) => (c === 'EMAIL' ? privacy.email : privacy.phone));
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Party news</h2>
        <p className="text-sm">
          Your tickets and reminders always reach you. These are for new parties and early access.
        </p>
      </div>
      <ul className="flex flex-col gap-4">
        {available.map((channel) => {
          const key = CHANNEL_KEY[channel];
          return (
            <li key={channel}>
              <label className="flex items-start gap-3">
                <Checkbox
                  className="mt-0.5"
                  checked={privacy.consent[key]}
                  disabled={busy}
                  onChange={(e) => {
                    const on = e.target.checked;
                    void save(
                      () => api.me.privacy.setConsent({ [key]: on }),
                      on ? `${CHANNEL_LABEL[channel]} news is on` : `${CHANNEL_LABEL[channel]} news is off`,
                    );
                  }}
                />
                <span>
                  <span className="font-semibold text-brand-white">
                    {CHANNEL_LABEL[channel]}{' '}
                    <span className="font-normal text-brand-grey">
                      {channel === 'EMAIL' ? privacy.email : privacy.phone}
                    </span>
                  </span>
                  <span className="block text-sm">{privacy.wording[key]}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Card>
  );
}

function DeleteMyData({ privacy }: { privacy: Privacy }) {
  const { save, busy, error } = useSave();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const request = privacy.deletionRequest;

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Delete my data</h2>
        <p className="text-sm">
          We remove your name, number, email, photo tags and points for good. We must keep a record of
          payments for accounting, without your details. More in our{' '}
          <Link href="/privacy" className="text-brand-blue hover:underline">
            privacy notice
          </Link>
          .
        </p>
      </div>
      {request?.status === 'PENDING' ? (
        <>
          <Alert tone="warning">
            You asked for this on {formatLagosDate(request.createdAt)}. We&apos;ll answer within 30 days. If
            you have a ticket for an upcoming party, we wait until after it.
          </Alert>
          <div>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void save(api.me.privacy.cancelDeletion, 'Request cancelled')}
            >
              I changed my mind
            </Button>
          </div>
        </>
      ) : open ? (
        <>
          <Field label="Anything you want to tell us? (optional)">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={async () => {
                const ok = await save(
                  () => api.me.privacy.requestDeletion(reason.trim() || undefined),
                  'Request sent',
                );
                if (ok) setOpen(false);
              }}
            >
              {busy ? 'Sending…' : 'Ask to delete my data'}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
              Keep my account
            </Button>
          </div>
        </>
      ) : (
        <>
          {request?.status === 'REJECTED' ? (
            <p className="text-sm">
              Your request of {formatLagosDate(request.createdAt)} was turned down; we sent you the reason.
              You can ask again.
            </p>
          ) : null}
          <div>
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              Delete my data…
            </Button>
          </div>
        </>
      )}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Card>
  );
}
