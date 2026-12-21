import type { Metadata } from 'next';
import { StaffAdmin } from '@/components/admin/staff-admin';

export const metadata: Metadata = { title: 'Staff' };

export default function StaffPage() {
  return <StaffAdmin />;
}
