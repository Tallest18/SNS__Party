import type { Metadata } from 'next';
import { AlbumAdmin } from '@/components/admin/gallery/album-admin';

export const metadata: Metadata = { title: 'Photo album' };

export default async function AlbumAdminPage(props: PageProps<'/admin/gallery/[eventId]'>) {
  const { eventId } = await props.params;
  return <AlbumAdmin eventId={eventId} />;
}
