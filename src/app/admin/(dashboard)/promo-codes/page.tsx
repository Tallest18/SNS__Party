import type { Metadata } from 'next';
import { PromoCodes } from '@/components/admin/promo-codes';

export const metadata: Metadata = { title: 'Promo codes' };

export default function PromoCodesPage() {
  return <PromoCodes />;
}
