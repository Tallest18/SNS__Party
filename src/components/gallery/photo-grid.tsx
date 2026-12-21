'use client';

/** Square thumbnails; a tap opens the photo at full size. */
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import type { PublicPhoto } from '@/types/api';
import { Lightbox } from './lightbox';

export function PhotoGrid<T extends PublicPhoto>({
  photos,
  actions,
  marked,
}: {
  photos: T[];
  actions?: (photo: T) => ReactNode;
  /** Photos the visitor is tagged in get a small "You" label. */
  marked?: Set<string>;
}) {
  const [open, setOpen] = useState<number | null>(null);
  // A photo can leave the list while it is open ("That's not me"): stay inside the list.
  const index = open === null ? null : Math.min(open, photos.length - 1);

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo ${i + 1}: ${photo.alt}`}
              className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-brand-surface"
            >
              <Image
                src={photo.thumbUrl}
                alt=""
                fill
                unoptimized
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover transition-transform motion-safe:group-hover:scale-105"
              />
              {marked?.has(photo.id) ? (
                <span className="absolute left-2 top-2 rounded-full bg-brand-blue px-2 py-0.5 text-xs font-bold text-brand-black">
                  You
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      {index !== null && index >= 0 ? (
        <Lightbox
          photos={photos}
          index={index}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          {...(actions ? { actions } : {})}
        />
      ) : null}
    </>
  );
}
