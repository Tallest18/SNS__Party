import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Unsubscribe } from '@/components/site/unsubscribe';
import { channelFromCode, UNSUBSCRIBE_TOKEN } from '@/lib/audience';

export const metadata: Metadata = {
  title: 'Unsubscribe',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function UnsubscribePage(props: PageProps<'/u/[token]'>) {
  const [{ token }, { c }] = await Promise.all([props.params, props.searchParams]);
  if (!UNSUBSCRIBE_TOKEN.test(token)) notFound();
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12">
      <h1 className="mb-6 font-display text-5xl text-brand-white">Unsubscribe</h1>
      <Unsubscribe token={token} channel={channelFromCode(typeof c === 'string' ? c : null)} />
    </div>
  );
}
