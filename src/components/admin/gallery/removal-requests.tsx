'use client';

/** "Please take this photo down": hide it in one tap, delete it, or keep it up. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime } from '@/lib/utils';
import type { PhotoRemoval, RemovalDecision } from '@/types/api';

const DONE: Record<RemovalDecision, string> = {
  HIDE: 'Photo hidden',
  DELETE: 'Photo deleted',
  KEEP: 'Photo stays up',
};

export function RemovalRequests() {
  const requests = useQuery({
    queryKey: ['admin', 'gallery', 'removals'],
    queryFn: () => api.admin.gallery.removals(),
  });
  if (requests.isPending) return <p role="status">Loading…</p>;
  if (requests.isError) return <Alert tone="danger">{errorMessage(requests.error)}</Alert>;
  if (requests.data.length === 0) return <p>No requests waiting.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {requests.data.map((request) => (
        <li key={request.id}>
          <RequestCard request={request} />
        </li>
      ))}
    </ul>
  );
}

function RequestCard({ request }: { request: PhotoRemoval }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: RemovalDecision) {
    if (decision === 'DELETE' && !window.confirm('Delete this photo for good? This cannot be undone.'))
      return;
    setBusy(true);
    setError(null);
    try {
      await api.admin.gallery.decideRemoval(request.id, decision);
      toast(DONE[decision]);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'gallery'] });
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4 sm:flex-row">
      <Image
        src={request.photo.thumbUrl}
        alt={request.photo.alt ?? 'The photo this request is about'}
        width={160}
        height={160}
        unoptimized
        className="size-40 shrink-0 rounded-xl object-cover"
      />
      <div className="flex flex-col items-start gap-2">
        <p className="font-bold text-brand-white">
          {request.party.title} {request.photo.isHidden ? <Badge tone="warning">Hidden already</Badge> : null}
        </p>
        <p className="text-sm">
          {request.from
            ? `${request.from.name}${request.from.phone ? ` (${request.from.phone})` : ''}`
            : 'Someone who was not signed in'}{' '}
          · {formatLagosDateTime(request.createdAt)}
        </p>
        {request.reason ? <p className="text-brand-white">“{request.reason}”</p> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => void decide('HIDE')}>
            Hide the photo
          </Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void decide('DELETE')}>
            Delete it
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void decide('KEEP')}>
            Keep it up
          </Button>
        </div>
      </div>
    </Card>
  );
}
