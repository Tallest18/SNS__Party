'use client';

/**
 * The ticket behind a WhatsApp / email link. The `k` key in the link is the credential; it stops
 * working when the ticket is transferred, so an old message can't be used to get in.
 */
import { useQuery } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { ShareCardPanel } from './share-card-panel';
import { TicketCard } from './ticket-card';

export function TicketLinkView() {
  const { id } = useParams<{ id: string }>();
  const key = useSearchParams().get('k') ?? '';
  const ticket = useQuery({
    queryKey: ['ticket-link', id, key],
    queryFn: () => api.tickets.byLink(id, key),
    enabled: Boolean(id && key),
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  if (!key) {
    return (
      <Alert tone="danger">This ticket link is incomplete. Open it again from your WhatsApp message.</Alert>
    );
  }
  if (ticket.isPending) {
    return (
      <Card role="status" className="text-center">
        Loading your ticket…
      </Card>
    );
  }
  if (ticket.isError) {
    const notFound =
      ticket.error instanceof ApiError && (ticket.error.status === 404 || ticket.error.status === 400);
    return (
      <Card className="flex flex-col gap-4">
        <Alert tone="danger">
          {notFound
            ? "This ticket link doesn't work. If the ticket was transferred, the new holder has a new link. Your tickets are always in My tickets."
            : errorMessage(ticket.error)}
        </Alert>
        <ButtonLink href="/account/tickets" variant="outline" className="self-start">
          Go to My tickets
        </ButtonLink>
      </Card>
    );
  }
  const data = ticket.data;
  return (
    <div className="flex flex-col gap-6">
      <TicketCard
        ticket={data}
        qrNote="Show this at the door. Turn your brightness up."
        actions={
          <ButtonLink href="/account/tickets" variant="outline" size="sm">
            Transfer or manage in My tickets
          </ButtonLink>
        }
      />
      {data.shareKey && data.status === 'VALID' && !data.event.past ? (
        <ShareCardPanel ticketId={data.id} shareKey={data.shareKey} eventSlug={data.event.slug} />
      ) : null}
    </div>
  );
}
