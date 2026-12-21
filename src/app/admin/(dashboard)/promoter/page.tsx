import type { Metadata } from 'next';
import { PromoterDashboard } from '@/components/admin/promoter-dashboard';

export const metadata: Metadata = { title: 'My sales' };

export default function PromoterPage() {
  return <PromoterDashboard />;
}
