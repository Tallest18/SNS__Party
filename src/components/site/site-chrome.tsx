/** Public site header, footer (with the anti-scam notice) and the floating WhatsApp button. */
import Image from 'next/image';
import Link from 'next/link';
import { formatPhoneInternational, whatsappLink } from '@/lib/phone';
import { siteDomain } from '@/lib/site';

const NAV = [
  { href: '/events', label: 'Events' },
  { href: '/gallery', label: 'Photos' },
  { href: '/past', label: 'Past editions' },
  // Phones get this one from the footer: the header has room for three.
  { href: '/about', label: 'About', wideOnly: true },
];

/** `logo`: the host's own logo from Settings → Look (Cloudinary); otherwise the SNS wordmark. */
export function SiteHeader({ logo }: { logo?: { url: string; width: number; height: number } | null }) {
  return (
    <header className="sticky top-0 z-30 border-b border-brand-border/60 bg-brand-black/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4">
        <Link href="/" aria-label="SNS home" className="shrink-0">
          {logo ? (
            <Image
              src={logo.url}
              alt="SNS: Sugar & Secrets"
              width={Math.round((logo.width / logo.height) * 48)}
              height={48}
              className="h-12 w-auto max-w-32 object-contain"
              priority
            />
          ) : (
            <Image src="/brand/sns-wordmark.svg" alt="SNS: Sugar & Secrets" width={96} height={48} priority />
          )}
        </Link>
        <nav aria-label="Main">
          <ul className="flex items-center text-sm font-semibold sm:gap-2">
            {NAV.map((item) => (
              <li key={item.href} className={item.wideOnly ? 'hidden sm:block' : undefined}>
                <Link
                  href={item.href}
                  className="whitespace-nowrap rounded-full px-2.5 py-2 text-brand-grey hover:bg-brand-surface hover:text-brand-white sm:px-3"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({
  whatsappNumber,
  instagramUrl,
}: {
  whatsappNumber: string | null;
  instagramUrl: string | null;
}) {
  return (
    <footer className="mt-16 border-t border-brand-border bg-brand-surface/40">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 md:grid-cols-[2fr_1fr]">
        <section
          aria-labelledby="scam-heading"
          className="rounded-2xl border border-brand-blue/40 bg-brand-black p-5"
        >
          <h2 id="scam-heading" className="font-bold text-brand-white">
            Avoid fake tickets
          </h2>
          <p className="mt-2 text-sm">
            Only buy SNS tickets on <strong className="text-brand-white">{siteDomain}</strong>
            {whatsappNumber ? (
              <>
                {' '}
                or from our official WhatsApp{' '}
                <strong className="whitespace-nowrap text-brand-white">
                  {formatPhoneInternational(whatsappNumber)}
                </strong>
              </>
            ) : null}
            . Anyone else selling SNS tickets is not us. Buying from a friend?{' '}
            <Link href="/verify" className="text-brand-blue hover:underline">
              Check the ticket first
            </Link>
            .
          </p>
        </section>
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-display text-2xl text-brand-white">Sugar &amp; Secrets</p>
          <Link href="/account/tickets" className="text-brand-blue hover:underline">
            My tickets
          </Link>
          <Link href="/account/rewards" className="text-brand-blue hover:underline">
            My rewards
          </Link>
          <Link href="/verify" className="text-brand-blue hover:underline">
            Check a ticket
          </Link>
          <Link href="/partner" className="text-brand-blue hover:underline">
            Partner with us or book SNS
          </Link>
          <Link href="/about" className="text-brand-blue hover:underline">
            About SNS
          </Link>
          {instagramUrl ? (
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-blue hover:underline"
            >
              Instagram
            </a>
          ) : null}
          {whatsappNumber ? (
            <a
              href={whatsappLink(whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-blue hover:underline"
            >
              WhatsApp us
            </a>
          ) : null}
          <Link href="/privacy" className="text-brand-blue hover:underline">
            Privacy
          </Link>
          <Link href="/account/privacy" className="text-brand-blue hover:underline">
            Stop messages or delete my data
          </Link>
          <p className="mt-2 text-xs">© {new Date().getFullYear()} SNS · Lagos, Nigeria</p>
        </div>
      </div>
    </footer>
  );
}

export function WhatsAppFloat({ number }: { number: string }) {
  return (
    <a
      href={whatsappLink(number, 'Hi SNS! ')}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with SNS on WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-brand-whatsapp text-brand-black shadow-lg shadow-black/50 transition-transform hover:scale-105"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 fill-current">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41" />
      </svg>
    </a>
  );
}
