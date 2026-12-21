import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/account-shell';
import { MyPhotos } from '@/components/account/my-photos';

export const metadata: Metadata = {
  title: 'My photos',
  robots: { index: false, follow: false },
};

export default function MyPhotosPage() {
  return (
    <AccountShell title="My photos">
      <MyPhotos />
    </AccountShell>
  );
}
