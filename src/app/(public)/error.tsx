'use client';

import { Button } from '@/components/ui/button';

/** Shown if a public page fails to load (e.g. the API is down). No technical details leak. */
export default function PublicError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-5 px-4 py-24 text-center">
      <h1 className="font-display text-5xl text-brand-white">Hold on…</h1>
      <p>Something went wrong loading this page. Please try again in a moment.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </section>
  );
}
