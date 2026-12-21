import Image from 'next/image';
import { AlbumCard } from '@/components/gallery/album-card';
import { Countdown } from '@/components/site/countdown';
import { EventCard } from '@/components/site/event-card';
import { FlyerImage } from '@/components/site/flyer-image';
import { SubscribeForm } from '@/components/site/subscribe-form';
import { Testimonials } from '@/components/site/testimonials';
import { ButtonLink, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Badge } from '@/components/ui/card';
import { EVENT_STATUS_LABEL } from '@/lib/events';
import { getAlbums, getEvents, getSiteInfo, getTestimonials } from '@/lib/public-data';
import { formatLagosClock, formatLagosDate, formatNaira, isPlaceholder } from '@/lib/utils';
import type { PublicAlbumSummary, PublicEventSummary, PublicSponsor } from '@/types/api';

export const revalidate = 30;

export default async function HomePage() {
  const [upcoming, past, testimonials, albums, site] = await Promise.all([
    getEvents('upcoming'),
    getEvents('past'),
    getTestimonials(),
    getAlbums(),
    getSiteInfo(),
  ]);
  const next = upcoming?.find((e) => e.status !== 'CANCELLED') ?? null;
  const later = (upcoming ?? []).filter((e) => e !== next && e.status !== 'CANCELLED');

  return (
    <>
      {next ? <Hero event={next} /> : <EmptyHero unavailable={upcoming === null} />}

      {later.length > 0 ? (
        <section aria-labelledby="later-heading" className="mx-auto w-full max-w-6xl px-4 py-10">
          <h2 id="later-heading" className="font-display text-4xl text-brand-white">
            Also coming up
          </h2>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {later.map((event) => (
              <li key={event.slug}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <SubscribeForm />

      <Testimonials items={testimonials} />

      {albums && albums.length > 0 ? (
        <PhotoHighlights albums={albums.slice(0, 3)} instagramUrl={site.instagramUrl} />
      ) : null}

      {past && past.length > 0 ? (
        <section aria-labelledby="past-heading" className="mx-auto w-full max-w-6xl px-4 py-10">
          <div className="flex items-end justify-between gap-4">
            <h2 id="past-heading" className="font-display text-4xl text-brand-white">
              Past <span className="text-brand-pink">editions</span>
            </h2>
            <div className="flex gap-1">
              <ButtonLink href="/gallery" variant="ghost" size="sm">
                Photos
              </ButtonLink>
              <ButtonLink href="/past" variant="ghost" size="sm">
                See all
              </ButtonLink>
            </div>
          </div>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {past.slice(0, 3).map((event) => (
              <li key={event.slug}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {site.sponsors.length > 0 ? <Sponsors sponsors={site.sponsors} /> : null}
    </>
  );
}

function PhotoHighlights({
  albums,
  instagramUrl,
}: {
  albums: PublicAlbumSummary[];
  instagramUrl: string | null;
}) {
  return (
    <section aria-labelledby="photos-heading" className="mx-auto w-full max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="photos-heading" className="font-display text-4xl text-brand-white">
          The <span className="text-brand-pink">photos</span>
        </h2>
        <div className="flex gap-1">
          {instagramUrl ? (
            <ExternalButtonLink href={instagramUrl} variant="ghost" size="sm">
              Instagram
            </ExternalButtonLink>
          ) : null}
          <ButtonLink href="/gallery" variant="ghost" size="sm">
            All photos
          </ButtonLink>
        </div>
      </div>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {albums.map((album) => (
          <li key={album.slug}>
            <AlbumCard album={album} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sponsor logos (Settings → Sponsors). Links are marked as sponsored for search engines. */
function Sponsors({ sponsors }: { sponsors: PublicSponsor[] }) {
  return (
    <section aria-labelledby="sponsors-heading" className="mx-auto w-full max-w-6xl px-4 py-10">
      <h2 id="sponsors-heading" className="text-sm font-semibold uppercase tracking-[0.3em]">
        With thanks to
      </h2>
      <ul className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-6">
        {sponsors.map((sponsor) => {
          const logo = (
            <Image
              src={sponsor.logo}
              alt={sponsor.name}
              width={Math.round((sponsor.width / sponsor.height) * 48)}
              height={48}
              unoptimized
              className="h-12 w-auto max-w-40 object-contain"
            />
          );
          return (
            <li key={sponsor.name}>
              {sponsor.url ? (
                <a href={sponsor.url} target="_blank" rel="sponsored noopener noreferrer" className="block">
                  {logo}
                </a>
              ) : (
                logo
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Hero({ event }: { event: PublicEventSummary }) {
  const onSale = event.status === 'ON_SALE';
  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-[1fr_minmax(0,26rem)] md:py-16"
    >
      <div className="order-2 md:order-1">
        <div className="flex flex-wrap gap-2">
          <Badge tone={onSale ? 'pink' : 'neutral'}>{EVENT_STATUS_LABEL[event.status]}</Badge>
          {event.area ? <Badge tone="blue">{event.area}, Lagos</Badge> : null}
          {event.minAge > 0 ? <Badge>{event.minAge}+</Badge> : null}
        </div>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.3em] text-brand-pink-bright">
          SNS presents
        </p>
        <h1
          id="hero-heading"
          className="mt-2 -rotate-2 font-display text-5xl leading-[0.95] text-brand-white motion-safe:animate-splash sm:text-7xl"
        >
          {event.title.replace(/^SNS\s+/i, '')}
        </h1>
        {event.tagline && !isPlaceholder(event.tagline) ? (
          <p className="mt-6 text-xl font-semibold text-brand-blue">{event.tagline}</p>
        ) : null}
        <p className="mt-4 text-lg text-brand-white">
          {formatLagosDate(event.startsAt)} · {formatLagosClock(event.startsAt)}
        </p>
        <div className="mt-8">
          <Countdown target={event.startsAt} />
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <ButtonLink href={`/e/${event.slug}#tickets`} size="lg">
            {onSale ? 'Get tickets' : 'See details'}
          </ButtonLink>
          {event.priceFromKobo !== null && onSale ? (
            <p className="font-semibold text-brand-pink-bright">From {formatNaira(event.priceFromKobo)}</p>
          ) : null}
        </div>
      </div>
      <div className="order-1 md:order-2">
        {event.flyer ? (
          <FlyerImage
            flyer={event.flyer}
            sizes="(min-width: 768px) 416px, 100vw"
            priority
            className="shadow-glow-pink"
          />
        ) : null}
      </div>
    </section>
  );
}

function EmptyHero({ unavailable }: { unavailable: boolean }) {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-20 text-center">
      <h1 className="-rotate-2 font-display text-6xl text-brand-white sm:text-7xl">
        Sugar <span className="text-brand-blue">&amp;</span> <span className="text-brand-pink">Secrets</span>
      </h1>
      {unavailable ? (
        <Alert tone="warning" className="mx-auto mt-8 max-w-md">
          We couldn&apos;t load the events just now. Please refresh in a moment.
        </Alert>
      ) : (
        <p className="mt-8 text-lg">The next secret is coming. Follow us and keep your phone close.</p>
      )}
    </section>
  );
}
