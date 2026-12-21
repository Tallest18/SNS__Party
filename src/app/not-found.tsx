import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="font-display text-8xl text-brand-pink">404</p>
      <h1 className="text-2xl font-bold text-brand-white">That page is a secret we can&apos;t find</h1>
      <p>
        The link may be old or mistyped. If someone sent you a ticket link that doesn&apos;t work, check
        you&apos;re on the official SNS site before paying anyone.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink href="/events">See upcoming parties</ButtonLink>
        <Link href="/" className="self-center text-brand-blue hover:underline">
          Home
        </Link>
      </div>
    </main>
  );
}
