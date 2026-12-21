import type { Metadata } from 'next';
import { EnquiryForm } from '@/components/site/enquiry-form';

export const metadata: Metadata = {
  title: 'Partner with SNS or book us',
  description:
    'Put your brand in the room, sponsor an edition, or have SNS throw your private party in Lagos.',
  alternates: { canonical: '/partner' },
};

const WAYS = [
  {
    title: 'Brands',
    body: 'Pouring, sampling, photo moments: be part of the night, not a banner on the wall.',
  },
  { title: 'Sponsors', body: 'Support an edition and reach the people who were there, and their friends.' },
  { title: 'Private parties', body: 'Birthdays, launches and end-of-year parties, done the SNS way.' },
];

export default function PartnerPage() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="font-display text-5xl text-brand-white sm:text-6xl">
        Partner <span className="text-brand-blue">with</span> <span className="text-brand-pink">SNS</span>
      </h1>
      <ul className="mt-8 grid gap-5 sm:grid-cols-3">
        {WAYS.map((way) => (
          <li key={way.title} className="border-l-2 border-brand-pink pl-4">
            <h2 className="font-bold text-brand-white">{way.title}</h2>
            <p className="mt-1 text-sm">{way.body}</p>
          </li>
        ))}
      </ul>
      <div className="mt-10">
        <EnquiryForm />
      </div>
    </section>
  );
}
