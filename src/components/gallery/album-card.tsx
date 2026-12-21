import Image from 'next/image';
import Link from 'next/link';
import { photoCountText } from '@/lib/gallery';
import { formatLagosDate } from '@/lib/utils';
import type { PublicAlbumSummary } from '@/types/api';

/** One album on the gallery page and in the home page's photo highlights. */
export function AlbumCard({ album, priority = false }: { album: PublicAlbumSummary; priority?: boolean }) {
  return (
    <Link
      href={`/gallery/${album.slug}`}
      className="group block overflow-hidden rounded-2xl border border-brand-border bg-brand-surface transition-colors hover:border-brand-pink"
    >
      <span className="relative block aspect-square">
        <Image
          src={album.cover.thumbUrl}
          alt=""
          fill
          unoptimized
          priority={priority}
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      </span>
      <span className="flex flex-col gap-1 p-4">
        <span className="text-xl font-bold text-brand-white group-hover:text-brand-pink-bright">
          {album.title}
        </span>
        <span className="text-sm">
          {formatLagosDate(album.startsAt)} · {photoCountText(album.photoCount)}
        </span>
      </span>
    </Link>
  );
}
