import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OrderReturn } from '@/components/checkout/order-return';
import { getSiteInfo } from '@/lib/public-data';

export const metadata: Metadata = {
  title: 'Your order',
  robots: { index: false, follow: false },
  // The URL carries the order reference: don't leak it to other sites.
  referrer: 'no-referrer',
};

export default async function CheckoutReturnPage() {
  const site = await getSiteInfo();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:py-12">
      <Suspense fallback={<p role="status">Checking your order…</p>}>
        <OrderReturn whatsappNumber={site.whatsappNumber} />
      </Suspense>
    </div>
  );
}
