import type { Metadata } from 'next';
import { GalleryAdmin } from '@/components/admin/gallery/gallery-admin';

export const metadata: Metadata = { title: 'Gallery' };

export default function GalleryAdminPage() {
  return <GalleryAdmin />;
}
