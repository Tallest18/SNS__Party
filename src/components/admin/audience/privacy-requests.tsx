'use client';

/**
 * Data deletion requests (NDPA 2023). Completing one wipes the person's details for good, so it
 * needs a 2FA code. Orders and amounts stay (accounting), without any personal details.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { StepUpCancelled, useStepUp } from '@/components/admin/step-up';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDate } from '@/lib/utils';
import type { DeletionRequest, DeletionStatus } from '@/types/api';

export function PrivacyRequests() {
  const [status, setStatus] = useState<DeletionStatus>('PENDING');
  const requests = useQuery({
    queryKey: ['admin', 'deletion-requests', status],
    queryFn: () => api.admin.audience.deletionRequests(status),
  });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        People can ask for their data to be deleted in My account. Answer within 30 days. To record a request
        you got by message, open the person&apos;s profile.
      </p>
      <Field label="Show" className="max-w-xs">
        <Select value={status} onChange={(e) => setStatus(e.target.value as DeletionStatus)}>
          <option value="PENDING">Waiting for an answer</option>
          <option value="COMPLETED">Deleted</option>
          <option value="REJECTED">Turned down</option>
        </Select>
      </Field>
      {requests.isPending ? <p role="status">Loading…</p> : null}
      {requests.isError ? <Alert tone="danger">{errorMessage(requests.error)}</Alert> : null}
      {requests.data?.length === 0 ? <Card>Nothing here.</Card> : null}
      <ul className="flex flex-col gap-3">
        {requests.data?.map((request) => (
          <li key={request.id}>
            <RequestRow request={request} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function RequestRow({ request }: { request: DeletionRequest }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { run, prompt } = useStepUp();
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: 'COMPLETE' | 'REJECT') {
    if (decision === 'REJECT' && note.trim().length < 3) {
      setError('Say why, so the person understands. They get this text.');
      return;
    }
    if (
      decision === 'COMPLETE' &&
      !window.confirm("Delete this person's details for good? This can't be undone.")
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await run(() =>
        api.admin.audience.decideDeletion(
          request.id,
          decision,
          decision === 'REJECT' ? note.trim() : undefined,
        ),
      );
      toast(decision === 'COMPLETE' ? 'Their data was deleted' : 'Request turned down');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'deletion-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audience'] });
    } catch (failure) {
      if (!(failure instanceof StepUpCancelled)) setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-brand-white">
          {request.contact ? (
            <Link href={`/admin/audience/${request.contact.id}`} className="hover:underline">
              {request.contact.name} {request.contact.phone ?? ''}
            </Link>
          ) : (
            'Deleted person'
          )}
        </span>
        <span>Asked on {formatLagosDate(request.createdAt)}</span>
        {request.reason ? <span>&ldquo;{request.reason}&rdquo;</span> : null}
        {request.resolvedAt ? <span>Answered on {formatLagosDate(request.resolvedAt)}</span> : null}
        {request.upcomingTickets > 0 ? (
          <Badge tone="warning" className="self-start">
            Holds {request.upcomingTickets} ticket{request.upcomingTickets === 1 ? '' : 's'} for an upcoming
            party
          </Badge>
        ) : null}
      </div>
      {request.status === 'PENDING' ? (
        <>
          {rejecting ? (
            <Field label="Why not? (they get this text)">
              <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
            </Field>
          ) : null}
          {prompt}
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="flex flex-wrap gap-2">
            {rejecting ? (
              <>
                <Button size="sm" variant="danger" disabled={busy} onClick={() => void decide('REJECT')}>
                  Turn down
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRejecting(false)}>
                  Back
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="danger" disabled={busy} onClick={() => void decide('COMPLETE')}>
                  {busy ? 'Deleting…' : 'Delete their data'}
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRejecting(true)}>
                  Turn down…
                </Button>
              </>
            )}
          </div>
        </>
      ) : null}
    </Card>
  );
}
