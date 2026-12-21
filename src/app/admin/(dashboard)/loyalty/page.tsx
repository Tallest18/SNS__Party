import type { Metadata } from 'next';
import { LoyaltyAdmin } from '@/components/admin/loyalty-admin';

export const metadata: Metadata = { title: 'Loyalty' };

export default function LoyaltyPage() {
  return <LoyaltyAdmin />;
}
