import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CheckoutForm } from '@/components/checkout/checkout-form';
import { initialBasket } from '@/lib/checkout';
import { getEvent, getSiteInfo } from '@/lib/public-data';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

// Live availability matters here: never serve a cached checkout page.
export const dynamic = 'force-dynamic';

export default async function CheckoutPage(props: PageProps<'/e/[slug]/checkout'>) {
  const [{ slug }, searchParams] = await Promise.all([props.params, props.searchParams]);
  const [event, site] = await Promise.all([getEvent(slug), getSiteInfo()]);
  if (!event) notFound();
  // No online payments yet, or the party is over: back to the event page (WhatsApp booking).
  if (!site.checkoutEnabled || event.status === 'PAST' || event.status === 'CANCELLED') {
    redirect(`/e/${event.slug}#tickets`);
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === 'string') params.set(key, value);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:py-12">
      <p className="text-sm">
        <Link href={`/e/${event.slug}`} className="text-brand-blue hover:underline">
          ← Back to the party
        </Link>
      </p>
      <h1 className="mt-2 font-display text-5xl text-brand-white">Get your tickets</h1>
      <div className="mt-8">
        <CheckoutForm
          event={event}
          initialBasket={initialBasket(event.tiers, params.get('tier'), params.get('qty'))}
          testMode={site.checkoutTestMode}
          whatsappNumber={site.whatsappNumber}
          rewardsEnabled={site.rewardsEnabled}
          showAccessCode={params.get('access') === '1'}
        />
      </div>
    </div>
  );
}
