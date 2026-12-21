import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AlbumView } from '@/components/gallery/album-view';
import { photoCountText } from '@/lib/gallery';
import { getAlbum } from '@/lib/public-data';
import { siteUrl } from '@/lib/site';
import { formatLagosDate } from '@/lib/utils';

export const revalidate = 60;

export async function generateMetadata(props: PageProps<'/gallery/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const album = await getAlbum(slug);
  if (!album) return { title: 'Photos not found' };
  const description = `${photoCountText(album.photoCount)} from ${album.eventTitle}. Find yours and download it.`;
  const cover = album.photos[0];
  return {
    title: `${album.title}: photos`,
    description,
    alternates: { canonical: `/gallery/${album.slug}` },
    openGraph: {
      title: `${album.title}: photos`,
      description,
      url: `/gallery/${album.slug}`,
      ...(cover ? { images: [{ url: cover.viewUrl, alt: cover.alt }] } : {}),
    },
  };
}

export default async function AlbumPage(props: PageProps<'/gallery/[slug]'>) {
  const { slug } = await props.params;
  const album = await getAlbum(slug);
  if (!album) notFound();
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="text-sm">
        <Link href="/gallery" className="text-brand-blue hover:underline">
          ← All photos
        </Link>
      </p>
      <h1 className="mt-2 font-display text-5xl text-brand-white">{album.title}</h1>
      <p className="mt-2">
        {formatLagosDate(album.startsAt)} · {photoCountText(album.photoCount)}
      </p>
      <div className="mt-8">
        {/* A fresh list when the page is rebuilt with new photos. */}
        <Suspense fallback={<p role="status">Loading the photos…</p>}>
          <AlbumView
            key={album.photos.map((p) => p.id).join()}
            album={album}
            shareUrl={new URL(`/gallery/${album.slug}`, siteUrl).toString()}
          />
        </Suspense>
      </div>
    </section>
  );
}
