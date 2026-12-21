import type { Metadata } from 'next';
import Link from 'next/link';
import { EventCard } from '@/components/site/event-card';
import { Alert } from '@/components/ui/card';
import { photoCountText } from '@/lib/gallery';
import { getAlbums, getEvents } from '@/lib/public-data';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Past editions',
  description: 'Every SNS (Sugar & Secrets) edition so far.',
  alternates: { canonical: '/past' },
};

export default async function PastEditionsPage() {
  const [events, albums] = await Promise.all([getEvents('past'), getAlbums()]);
  const photos = new Map(albums?.map((album) => [album.slug, album.photoCount]));
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="font-display text-5xl text-brand-white sm:text-6xl">
        Past <span className="text-brand-pink">editions</span>
      </h1>
      <p className="mt-3 max-w-xl">Every SNS so far, and the photos from each night.</p>
      {events === null ? (
        <Alert tone="warning" className="mt-8 max-w-md">
          We couldn&apos;t load past editions just now. Please refresh in a moment.
        </Alert>
      ) : events.length === 0 ? (
        <p className="mt-8">No past editions yet.</p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <li key={event.slug} className="flex flex-col gap-2">
              <EventCard event={event} />
              {photos.has(event.slug) ? (
                <Link
                  href={`/gallery/${event.slug}`}
                  className="px-4 py-1 text-sm font-semibold text-brand-blue hover:underline"
                >
                  See {photoCountText(photos.get(event.slug)!)} →
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
