import type { Metadata } from 'next';
import { AudienceAdmin } from '@/components/admin/audience/audience-admin';

export const metadata: Metadata = { title: 'Audience' };

export default function AudiencePage() {
  return <AudienceAdmin />;
}
