import type { Metadata } from 'next';
import Link from 'next/link';
import { formatPhoneInternational, whatsappLink } from '@/lib/phone';
import { getSiteInfo } from '@/lib/public-data';

export const metadata: Metadata = {
  title: 'Privacy notice',
  description: 'What SNS collects when you buy a ticket, why, who helps us, and your rights.',
  alternates: { canonical: '/privacy' },
};

// Plain-language notice written for the Nigeria Data Protection Act 2023. The host should have it
// reviewed before launch (DECISIONS.md).
export default async function PrivacyPage() {
  const site = await getSiteInfo();
  const contact = site.whatsappNumber ? (
    <a href={whatsappLink(site.whatsappNumber)} className="text-brand-blue hover:underline">
      WhatsApp {formatPhoneInternational(site.whatsappNumber)}
    </a>
  ) : (
    'our official WhatsApp'
  );

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-8 md:py-12 [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-brand-white [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-inside [&_ul]:list-disc">
      <h1 className="font-display text-5xl text-brand-white">Privacy notice</h1>
      <p>
        SNS (Sugar &amp; Secrets) runs parties in Lagos. This notice explains what we collect when you buy or
        receive a ticket, why, and what you can ask us to do with it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          Your name and WhatsApp number (and email, if you give one), and the same for friends you send
          tickets to.
        </li>
        <li>Your orders and tickets: what you bought, when, and whether a ticket was used at the door.</li>
        <li>
          Payment results from Paystack (paid or not, amount, method). We never see or store your card
          details.
        </li>
        <li>Photos from the party, and which ones you&apos;re tagged in (by you or by us).</li>
        <li>What you tell us: party feedback, partner and booking messages, and your reward points.</li>
        <li>
          Basic security records: IP address and device information for sign-ins, checkouts and abuse
          prevention.
        </li>
        <li>
          Visit counts: which of our pages were opened and where the visit came from (for example a WhatsApp
          status or Instagram). See “Counting visits” below.
        </li>
      </ul>

      <h2>Why</h2>
      <ul>
        <li>
          To sell you tickets, send them to you on WhatsApp/email and let you in at the door (our contract
          with you).
        </li>
        <li>
          To stop fraud, fake tickets and abuse, and to keep our systems secure (our legitimate interest).
        </li>
        <li>To keep accounting records the law requires.</li>
        <li>
          Party news and early access, <strong>only if you ticked the box</strong>. You can stop them any time
          by replying STOP on WhatsApp, using the unsubscribe link in an email or text, or in{' '}
          <Link href="/account/privacy" className="text-brand-blue hover:underline">
            Messages &amp; privacy
          </Link>
          .
        </li>
        <li>
          To share photos of the night in our gallery, and tell you on WhatsApp when there are photos of you
          (our legitimate interest). We never show names next to photos.
        </li>
        <li>
          To learn which of our messages work: whether a message was delivered or read, and whether its link
          was opened.
        </li>
      </ul>

      <h2>Counting visits</h2>
      <p>
        To know which posts bring people to a party, we count page views and ticket purchases. Each browser
        tab gets a random number that is forgotten when you close the tab; we store only a scrambled version
        of it, never your IP address, and we don&apos;t use cookies or advertising trackers for this. If your
        browser sends a “Do Not Track” or “Global Privacy Control” signal, we don&apos;t count your visit at
        all. Visit counts are deleted after about two years.
      </p>

      <h2>Who helps us</h2>
      <p>We share only what each service needs to do its job:</p>
      <ul>
        <li>Paystack: card, bank transfer and USSD payments.</li>
        <li>Meta (WhatsApp Business): sending your tickets, reminders and sign-in codes, and party news.</li>
        <li>Resend: sending emails, if you gave an email.</li>
        <li>Termii: sending text messages (SMS), if you agreed to them.</li>
        <li>Cloudinary: storing the flyers and party photos. Location details are removed first.</li>
        <li>Cloudflare: the “are you human” check that keeps bots out.</li>
        <li>Our hosting, database and error-monitoring providers, which store and run the platform.</li>
      </ul>
      <p>Some of these services process data outside Nigeria. We never sell your data.</p>

      <h2>How long we keep it</h2>
      <p>
        Order and payment records are kept for as long as the law requires for accounting. If you ask us to
        delete your data, we remove your personal details from them and keep only the amounts. Marketing
        preferences are kept until you change them. Security records are kept for a limited time and then
        deleted.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see the data we hold about you, correct it, delete it (unless we must keep it by law),
        or withdraw your marketing consent. The quickest way to stop messages or ask for deletion is{' '}
        <Link href="/account/privacy" className="text-brand-blue hover:underline">
          Messages &amp; privacy
        </Link>{' '}
        in your account. You can also contact us on {contact}. We answer within 30 days. If you&apos;re not
        happy with our answer, you can complain to the Nigeria Data Protection Commission (NDPC).
      </p>

      <h2>Photos</h2>
      <p>
        We take photos at our parties. If you&apos;re in one and don&apos;t want to be, open it in the{' '}
        <Link href="/gallery" className="text-brand-blue hover:underline">
          gallery
        </Link>{' '}
        and tap “Remove this photo”. You don&apos;t need an account or a reason. Your feedback is only shown
        on the website if you ticked the box that allows it.
      </p>

      <h2>Keeping your ticket safe</h2>
      <p>
        Your QR is personal: don&apos;t post it. If you can&apos;t go, transfer it from{' '}
        <Link href="/account/tickets" className="text-brand-blue hover:underline">
          My tickets
        </Link>{' '}
        so your friend gets their own. To check a ticket someone is selling you, use{' '}
        <Link href="/verify" className="text-brand-blue hover:underline">
          Check a ticket
        </Link>
        .
      </p>
    </article>
  );
}
