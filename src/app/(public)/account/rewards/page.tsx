import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/account-shell';
import { MyRewards } from '@/components/account/my-rewards';

export const metadata: Metadata = {
  title: 'My rewards',
  robots: { index: false, follow: false },
};

export default function MyRewardsPage() {
  return (
    <AccountShell title="My rewards">
      <MyRewards />
    </AccountShell>
  );
}
