import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AttendeeLogin } from '@/components/account/attendee-login';

export const metadata: Metadata = {
  title: 'Sign in to My tickets',
  robots: { index: false, follow: false },
};

export default function AccountLoginPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <Suspense fallback={<p role="status">Loading…</p>}>
        <AttendeeLogin />
      </Suspense>
    </div>
  );
}
