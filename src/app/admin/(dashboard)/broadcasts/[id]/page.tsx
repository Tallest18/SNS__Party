import type { Metadata } from 'next';
import { BroadcastDetail } from '@/components/admin/broadcasts/broadcast-detail';

export const metadata: Metadata = { title: 'Broadcast' };

export default async function BroadcastPage(props: PageProps<'/admin/broadcasts/[id]'>) {
  const { id } = await props.params;
  return <BroadcastDetail id={id} />;
}
