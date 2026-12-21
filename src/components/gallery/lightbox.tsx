'use client';

/**
 * One photo, full screen. A native <dialog>: the browser keeps the focus inside, closes it on Esc and
 * puts the focus back on the photo it came from. Arrow keys and swipes move through the album.
 */
import Image from 'next/image';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type TouchEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { stepPhoto } from '@/lib/gallery';
import type { PublicPhoto } from '@/types/api';
import { RemovalForm } from './removal-form';

const SWIPE_PX = 50;

export function Lightbox<T extends PublicPhoto>({
  photos,
  index,
  onIndex,
  onClose,
  actions,
}: {
  photos: T[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  /** Extra buttons for this photo ("That's me"). */
  actions?: (photo: T) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const [asking, setAsking] = useState(false);
  const photo = photos[index];

  useEffect(() => {
    // No close() on clean-up: it would fire onClose when React re-runs effects in development.
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  if (!photo) return null;

  function go(step: number) {
    setAsking(false);
    onIndex(stepPhoto(index, step, photos.length));
  }

  function onKeyDown(event: KeyboardEvent) {
    if ((event.target as HTMLElement).closest('input, textarea')) return;
    if (event.key === 'ArrowRight') go(1);
    if (event.key === 'ArrowLeft') go(-1);
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touchX.current;
    touchX.current = null;
    const end = event.changedTouches[0]?.clientX;
    if (start === null || end === undefined || Math.abs(end - start) < SWIPE_PX) return;
    go(end < start ? 1 : -1);
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Photo viewer"
      onClose={onClose}
      onKeyDown={onKeyDown}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-brand-black text-brand-grey"
    >
      <div className="flex min-h-full flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p aria-live="polite" className="text-sm">
            Photo <span className="text-brand-white">{index + 1}</span> of {photos.length}
          </p>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => dialog.current?.close()}
            aria-label="Close photo"
          >
            <span aria-hidden="true" className="text-2xl">
              ×
            </span>
          </Button>
        </div>

        <div
          className="relative flex flex-1 items-center justify-center px-2"
          onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
          onTouchEnd={onTouchEnd}
        >
          <Image
            key={photo.id}
            src={photo.viewUrl}
            alt={photo.alt}
            width={photo.width ?? 1600}
            height={photo.height ?? 1067}
            unoptimized
            priority
            className="max-h-[70dvh] w-auto max-w-full rounded-xl object-contain"
          />
          {photos.length > 1 ? (
            <>
              <Button
                size="icon"
                variant="secondary"
                className="absolute left-2 top-1/2 -translate-y-1/2"
                onClick={() => go(-1)}
                aria-label="Previous photo"
              >
                <span aria-hidden="true">←</span>
              </Button>
              <Button
                size="icon"
                variant="secondary"
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={() => go(1)}
                aria-label="Next photo"
              >
                <span aria-hidden="true">→</span>
              </Button>
            </>
          ) : null}
        </div>

        <div className="mx-auto w-full max-w-2xl px-4 py-5">
          {asking ? (
            <RemovalForm key={photo.id} photoId={photo.id} onClose={() => setAsking(false)} />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a
                href={photo.downloadUrl}
                download
                rel="noopener noreferrer"
                className={buttonVariants({ size: 'sm' })}
              >
                Download
              </a>
              {actions?.(photo)}
              <Button size="sm" variant="ghost" onClick={() => setAsking(true)}>
                Remove this photo
              </Button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
