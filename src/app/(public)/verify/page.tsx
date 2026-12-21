import type { Metadata } from 'next';
import { VerifyForm } from '@/components/tickets/verify-form';

export const metadata: Metadata = {
  title: 'Check a ticket',
  description: 'Buying an SNS ticket from someone? Check the code is real before you pay.',
  alternates: { canonical: '/verify' },
};

export default function VerifyPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 md:py-12">
      <h1 className="font-display text-5xl text-brand-white">Is this ticket real?</h1>
      <p className="mt-3">
        Buying a ticket from a friend? Check its code before you pay. The safest way is a transfer: the seller
        sends it from My tickets and you get your own QR on WhatsApp, while theirs stops working.
      </p>
      <div className="mt-6">
        <VerifyForm />
      </div>
    </div>
  );
}
