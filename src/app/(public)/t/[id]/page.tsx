import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TicketLinkView } from '@/components/tickets/ticket-link-view';

export const metadata: Metadata = {
  title: 'Your ticket',
  robots: { index: false, follow: false },
  // The link's key is a credential: never send it to another site in the Referer header.
  referrer: 'no-referrer',
};

export default function TicketPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 md:py-12">
      <Suspense fallback={<p role="status">Loading your ticket…</p>}>
        <TicketLinkView />
      </Suspense>
    </div>
  );
}
