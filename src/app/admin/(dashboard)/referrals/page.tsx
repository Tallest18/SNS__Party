import type { Metadata } from 'next';
import { ReferralsAdmin } from '@/components/admin/referrals-admin';

export const metadata: Metadata = { title: 'Referrals' };

export default function ReferralsPage() {
  return <ReferralsAdmin />;
}
