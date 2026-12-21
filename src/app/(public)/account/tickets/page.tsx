import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/account-shell';
import { MyTickets } from '@/components/account/my-tickets';

export const metadata: Metadata = {
  title: 'My tickets',
  robots: { index: false, follow: false },
};

export default function MyTicketsPage() {
  return (
    <AccountShell title="My tickets">
      <MyTickets />
    </AccountShell>
  );
}
