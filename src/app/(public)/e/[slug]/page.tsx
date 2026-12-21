import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Countdown } from '@/components/site/countdown';
import { FlyerImage } from '@/components/site/flyer-image';
import { ReferralLeaderboard } from '@/components/site/referral-leaderboard';
import { ReferralTracker } from '@/components/site/referral-tracker';
import { ShareButtons } from '@/components/site/share-buttons';
import { TicketTiers } from '@/components/site/ticket-tiers';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { EVENT_STATUS_LABEL, eventJsonLd, flyerSize, serializeJsonLd } from '@/lib/events';
import { photoCountText } from '@/lib/gallery';
import { getAlbums, getEvent, getSiteInfo } from '@/lib/public-data';
import { siteUrl } from '@/lib/site';
import { formatLagosClock, formatLagosDate, isPlaceholder } from '@/lib/utils';

export const revalidate = 30;

const pageUrl = (slug: string) => new URL(`/e/${slug}`, siteUrl).toString();

export async function generateMetadata(props: PageProps<'/e/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const event = await getEvent(slug);
  if (!event) return { title: 'Event not found' };
  const description = [
    `${formatLagosDate(event.startsAt)}, ${formatLagosClock(event.startsAt)}`,
    event.area ? `${event.area}, Lagos` : 'Lagos',
    event.tagline && !isPlaceholder(event.tagline) ? event.tagline : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    title: event.title,
    description,
    alternates: { canonical: `/e/${event.slug}` },
    openGraph: {
      type: 'website',
      title: event.title,
      description,
      url: `/e/${event.slug}`,
      ...(event.flyer
        ? { images: [{ url: event.flyer.url, ...flyerSize(event.flyer), alt: event.flyer.alt }] }
        : {}),
    },
    twitter: { card: 'summary_large_image', title: event.title, description },
  };
}

export default async function EventPage(props: PageProps<'/e/[slug]'>) {
  const { slug } = await props.params;
  const [event, site] = await Promise.all([getEvent(slug), getSiteInfo()]);
  if (!event) notFound();

  const url = pageUrl(event.slug);
  const upcoming = event.status !== 'PAST' && event.status !== 'CANCELLED';
  const album = upcoming ? undefined : (await getAlbums())?.find((a) => a.slug === event.slug);

  return (
    <article className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-8 md:grid-cols-[minmax(0,26rem)_1fr] md:py-12">
      <script
        type="application/ld+json"
        // Reviewed exception to react/no-danger: JSON-LD must be raw script text. serializeJsonLd escapes "<",
        // so event text can't close the tag (tested in events.test.ts), and it only contains our own API data.
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(eventJsonLd(event, url, siteUrl)) }}
      />
      {upcoming ? <ReferralTracker eventSlug={event.slug} /> : null}

      <div className="md:sticky md:top-24 md:self-start">
        {event.flyer ? (
          <FlyerImage
            flyer={event.flyer}
            sizes="(min-width: 768px) 416px, 100vw"
            priority
            className="shadow-glow-pink"
          />
        ) : null}
        <div className="mt-4">
          <ShareButtons event={event} url={url} />
        </div>
      </div>

      <div className="flex flex-col gap-8">
        <header>
          <div className="flex flex-wrap gap-2">
            <Badge
              tone={event.status === 'ON_SALE' ? 'pink' : event.status === 'CANCELLED' ? 'danger' : 'neutral'}
            >
              {EVENT_STATUS_LABEL[event.status]}
            </Badge>
            {event.theme && !isPlaceholder(event.theme) ? <Badge>{event.theme}</Badge> : null}
            {event.minAge > 0 ? <Badge>{event.minAge}+ only</Badge> : null}
          </div>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] text-brand-white sm:text-6xl">
            {event.title}
          </h1>
          {event.tagline && !isPlaceholder(event.tagline) ? (
            <p className="mt-4 text-xl font-semibold text-brand-blue">{event.tagline}</p>
          ) : null}
        </header>

        <dl className="grid gap-4 sm:grid-cols-2">
          <Card>
            <dt className="text-xs font-semibold uppercase tracking-widest">When</dt>
            <dd className="mt-1 text-lg font-semibold text-brand-white">{formatLagosDate(event.startsAt)}</dd>
            <dd>
              {formatLagosClock(event.startsAt)}
              {event.doorsOpenAt ? ` · doors ${formatLagosClock(event.doorsOpenAt)}` : ''}
            </dd>
          </Card>
          <Card>
            <dt className="text-xs font-semibold uppercase tracking-widest">Where</dt>
            {event.venue?.revealed && event.venue.name ? (
              <>
                <dd className="mt-1 text-lg font-semibold text-brand-white">{event.venue.name}</dd>
                <dd>{event.venue.address}</dd>
                {event.venue.mapUrl ? (
                  <dd>
                    <a
                      href={event.venue.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-blue hover:underline"
                    >
                      Open in Maps
                    </a>
                  </dd>
                ) : null}
              </>
            ) : (
              <>
                <dd className="mt-1 text-lg font-semibold text-brand-white">
                  {event.area ?? 'Lagos'}
                  {event.city && event.area ? `, ${event.city}` : ''}
                </dd>
                {event.venue?.revealNote ? <dd className="text-sm">{event.venue.revealNote}</dd> : null}
              </>
            )}
          </Card>
        </dl>

        {upcoming ? <Countdown target={event.startsAt} /> : null}

        <section id="tickets" aria-labelledby="tickets-heading" className="scroll-mt-24">
          <h2 id="tickets-heading" className="font-display text-4xl text-brand-white">
            Tickets
          </h2>
          <div className="mt-4">
            {event.status === 'PAST' ? (
              <div className="flex flex-col items-start gap-4">
                <p>This party has happened. See you at the next one!</p>
                {album ? (
                  <ButtonLink href={`/gallery/${album.slug}`}>
                    See {photoCountText(album.photoCount)} from the night
                  </ButtonLink>
                ) : null}
              </div>
            ) : event.status === 'CANCELLED' ? (
              <p>This event was cancelled.</p>
            ) : (
              <TicketTiers
                event={event}
                whatsappNumber={site.whatsappNumber}
                checkoutEnabled={site.checkoutEnabled}
              />
            )}
          </div>
        </section>

        {upcoming ? <ReferralLeaderboard eventSlug={event.slug} /> : null}

        {event.description ? (
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-2xl font-bold text-brand-white">
              About the party
            </h2>
            <p className="mt-2 whitespace-pre-line">{event.description}</p>
          </section>
        ) : null}

        {event.dressCode || event.whatToBring.length > 0 ? (
          <section aria-label="Dress code and what to bring" className="grid gap-4 sm:grid-cols-2">
            {event.dressCode ? (
              <Card>
                <h2 className="font-bold text-brand-white">Dress code</h2>
                <p className="mt-1">{event.dressCode}</p>
              </Card>
            ) : null}
            {event.whatToBring.length > 0 ? (
              <Card>
                <h2 className="font-bold text-brand-white">What to bring</h2>
                <ul className="mt-1 list-inside list-disc">
                  {event.whatToBring.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </section>
        ) : null}

        {event.lineup.filter((l) => !isPlaceholder(l.name)).length > 0 ? (
          <section aria-labelledby="lineup-heading">
            <h2 id="lineup-heading" className="text-2xl font-bold text-brand-white">
              Lineup
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {event.lineup
                .filter((l) => !isPlaceholder(l.name))
                .map((l) => (
                  <li key={l.name}>
                    <Badge tone="blue">
                      {l.name}
                      {l.role ? ` · ${l.role}` : ''}
                    </Badge>
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        {event.faqs.length > 0 ? (
          <section aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="text-2xl font-bold text-brand-white">
              Good to know
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              {event.faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-xl border border-brand-border bg-brand-surface px-4 py-3"
                >
                  <summary className="cursor-pointer font-semibold text-brand-white">{faq.question}</summary>
                  <p className="mt-2">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
