import type { Metadata } from 'next';
import { EventCard } from '@/components/site/event-card';
import { ButtonLink } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { getEvents } from '@/lib/public-data';

export const revalidate = 30;

export const metadata: Metadata = {
  title: 'Events',
  description: 'Upcoming SNS (Sugar & Secrets) parties in Lagos. Get your tickets on the official site.',
  alternates: { canonical: '/events' },
};

export default async function EventsPage() {
  const events = await getEvents('upcoming');
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="font-display text-5xl text-brand-white sm:text-6xl">
        Upcoming <span className="text-brand-pink">parties</span>
      </h1>
      {events === null ? (
        <Alert tone="warning" className="mt-8 max-w-md">
          We couldn&apos;t load the events just now. Please refresh in a moment.
        </Alert>
      ) : events.length === 0 ? (
        <p className="mt-8 text-lg">Nothing announced yet. The next secret is coming soon.</p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <li key={event.slug}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}
      <ButtonLink href="/past" variant="outline" className="mt-10">
        Past editions
      </ButtonLink>
    </section>
  );
}
