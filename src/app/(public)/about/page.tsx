import type { Metadata } from 'next';
import Image from 'next/image';
import { ButtonLink, ExternalButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatPhoneInternational, whatsappLink } from '@/lib/phone';
import { getSiteInfo } from '@/lib/public-data';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'About SNS',
  description: 'SNS (Sugar & Secrets) throws themed house parties in Lagos.',
  alternates: { canonical: '/about' },
};

// TODO(host): replace with the host's own words (DECISIONS.md D-38).
const POINTS = [
  {
    title: 'Themed nights',
    body: 'Every SNS has its own theme, flyer and dress code, from pool parties to Christmas.',
  },
  { title: 'Food, drinks, games', body: 'Come hungry, come thirsty, come ready to vibe.' },
  {
    title: 'Safe and private',
    body: 'The exact address goes to ticket holders only, and every ticket is checked at the door.',
  },
];

export default async function AboutPage() {
  const site = await getSiteInfo();
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="flex items-center gap-5">
        <Image src="/brand/sns-logo.jpg" alt="SNS logo" width={96} height={96} className="rounded-2xl" />
        <h1 className="font-display text-5xl text-brand-white sm:text-6xl">
          Sugar <span className="text-brand-blue">&amp;</span>{' '}
          <span className="text-brand-pink">Secrets</span>
        </h1>
      </div>
      <p className="mt-6 max-w-2xl text-lg">
        SNS is a Lagos house-party series. Each edition is a new secret: a new theme, a new flyer and the same
        good people.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {POINTS.map((point) => (
          <li key={point.title}>
            <Card className="h-full">
              <h2 className="font-bold text-brand-white">{point.title}</h2>
              <p className="mt-1 text-sm">{point.body}</p>
            </Card>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex flex-wrap gap-3">
        <ButtonLink href="/events">See upcoming parties</ButtonLink>
        <ButtonLink href="/partner" variant="outline">
          Partner with us or book SNS
        </ButtonLink>
        {site.whatsappNumber ? (
          <ExternalButtonLink variant="whatsapp" href={whatsappLink(site.whatsappNumber, 'Hi SNS! ')}>
            WhatsApp {formatPhoneInternational(site.whatsappNumber)}
          </ExternalButtonLink>
        ) : null}
      </div>
    </section>
  );
}
