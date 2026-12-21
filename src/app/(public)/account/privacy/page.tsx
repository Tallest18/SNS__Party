import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/account-shell';
import { MyPrivacy } from '@/components/account/my-privacy';

export const metadata: Metadata = {
  title: 'Messages & privacy',
  robots: { index: false, follow: false },
};

export default function MyPrivacyPage() {
  return (
    <AccountShell title="Messages & privacy">
      <MyPrivacy />
    </AccountShell>
  );
}
