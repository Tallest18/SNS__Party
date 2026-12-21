import type { Metadata } from 'next';
import { EnquiriesAdmin } from '@/components/admin/enquiries-admin';

export const metadata: Metadata = { title: 'Enquiries' };

export default function EnquiriesPage() {
  return <EnquiriesAdmin />;
}
