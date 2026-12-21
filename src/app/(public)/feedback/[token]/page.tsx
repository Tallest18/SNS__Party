import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FeedbackPage } from '@/components/feedback/feedback-form';
import { FEEDBACK_TOKEN } from '@/lib/site';

export const metadata: Metadata = {
  title: 'How was the party?',
  robots: { index: false, follow: false },
  // The link is personal: never pass it on to other sites.
  referrer: 'no-referrer',
};

export default async function Page(props: PageProps<'/feedback/[token]'>) {
  const { token } = await props.params;
  if (!FEEDBACK_TOKEN.test(token)) notFound();
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="mb-6 font-display text-5xl text-brand-white">
        How was <span className="text-brand-pink">it</span>?
      </h1>
      <FeedbackPage token={token} />
    </div>
  );
}
