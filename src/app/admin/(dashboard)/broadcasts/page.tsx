import type { Metadata } from 'next';
import { BroadcastsAdmin } from '@/components/admin/broadcasts/broadcasts-admin';

export const metadata: Metadata = { title: 'Broadcasts' };

export default function BroadcastsPage() {
  return <BroadcastsAdmin />;
}
