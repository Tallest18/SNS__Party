'use client';

import { useParams } from 'next/navigation';
import { GuestListView } from '@/components/admin/guest-list';

export default function GuestListPage() {
  const { id } = useParams<{ id: string }>();
  return <GuestListView eventId={id} />;
}
