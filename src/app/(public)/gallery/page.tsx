import type { Metadata } from 'next';
import { AlbumCard } from '@/components/gallery/album-card';
import { Alert } from '@/components/ui/card';
import { getAlbums } from '@/lib/public-data';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Photos',
  description: 'Photos from every SNS (Sugar & Secrets) party. Find yours and download it.',
  alternates: { canonical: '/gallery' },
};

export default async function GalleryPage() {
  const albums = await getAlbums();
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="font-display text-5xl text-brand-white sm:text-6xl">
        The <span className="text-brand-pink">photos</span>
      </h1>
      <p className="mt-3 max-w-xl">
        What happened at SNS, in pictures. Find yourself, download your photos, and send them to the friends
        you came with.
      </p>
      {albums === null ? (
        <Alert tone="warning" className="mt-8 max-w-md">
          We couldn&apos;t load the photos just now. Please refresh in a moment.
        </Alert>
      ) : albums.length === 0 ? (
        <p className="mt-8">The first photos go up right after the next party.</p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album, index) => (
            <li key={album.slug}>
              <AlbumCard album={album} priority={index === 0} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
