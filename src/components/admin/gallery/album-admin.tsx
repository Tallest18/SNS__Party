'use client';

/** One party's album: upload many photos at once, publish, hide, tag and delete. Works from a phone. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { photoCountText, stepPhoto } from '@/lib/gallery';
import type { AdminAlbum, AdminPhoto } from '@/types/api';
import { PhotoEditor } from './photo-editor';
import { PhotoUpload } from './photo-upload';

export function AlbumAdmin({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient();
  const key = ['admin', 'gallery', 'album', eventId];
  const album = useQuery({ queryKey: key, queryFn: () => api.admin.gallery.album(eventId) });
  const [openId, setOpenId] = useState<string | null>(null);

  if (album.isPending) return <p role="status">Loading the album…</p>;
  if (album.isError) return <Alert tone="danger">{errorMessage(album.error)}</Alert>;
  const { photos } = album.data;
  const open = photos.findIndex((p) => p.id === openId);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'gallery'] });
  const change = (update: (photos: AdminPhoto[]) => AdminPhoto[]) =>
    queryClient.setQueryData<AdminAlbum>(key, (old) => (old ? { ...old, photos: update(old.photos) } : old));
  const replace = (photo: AdminPhoto) => change((list) => list.map((p) => (p.id === photo.id ? photo : p)));

  return (
    <div className="flex flex-col gap-6">
      <Header album={album.data} onChanged={refresh} />
      {/* Read again after every upload: after a dropped connection some photos may be saved anyway. */}
      <PhotoUpload eventId={eventId} room={album.data.maxPhotos - photos.length} onDone={refresh} />
      {photos.length === 0 ? (
        <p>No photos yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <PhotoTile
                photo={photo}
                number={index + 1}
                onOpen={() => setOpenId(photo.id)}
                onChanged={replace}
              />
            </li>
          ))}
        </ul>
      )}
      {open >= 0 ? (
        <PhotoEditor
          eventId={eventId}
          photo={photos[open]!}
          position={`${open + 1} of ${photos.length}`}
          onStep={(step) => setOpenId(photos[stepPhoto(open, step, photos.length)]!.id)}
          onChanged={replace}
          onDeleted={(id) => {
            setOpenId(null);
            change((list) => list.filter((p) => p.id !== id));
          }}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </div>
  );
}

function Header({ album, onChanged }: { album: AdminAlbum; onChanged: () => Promise<unknown> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hidden = album.photos.filter((p) => p.isHidden).length;

  async function publish(isPublished: boolean) {
    setBusy(true);
    setError(null);
    try {
      await api.admin.gallery.updateAlbum(album.eventId, { isPublished });
      await onChanged();
      toast(isPublished ? 'The album is on the site' : 'The album is off the site');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Link href="/admin/gallery" className="text-sm text-brand-blue hover:underline">
        ← Gallery
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-brand-white">{album.eventTitle}</h1>
          <p className="text-sm">
            {photoCountText(album.photos.length)}
            {hidden > 0 ? `, ${hidden} hidden` : ''}{' '}
            {album.isPublished ? <Badge tone="success">On the site</Badge> : <Badge>Not published</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {album.isPublished ? (
            <>
              <Link href={`/gallery/${album.slug}`} className="text-sm text-brand-blue hover:underline">
                View on the site
              </Link>
              <Button variant="outline" disabled={busy} onClick={() => void publish(false)}>
                Take off the site
              </Button>
            </>
          ) : (
            <Button disabled={busy || album.photos.length === 0} onClick={() => void publish(true)}>
              Publish album
            </Button>
          )}
        </div>
      </div>
      {album.isPublished ? null : (
        <p className="text-sm">
          Only staff can see these until you publish. After that, guests you tagged get a WhatsApp with a link
          to their photos.
        </p>
      )}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

function PhotoTile({
  photo,
  number,
  onOpen,
  onChanged,
}: {
  photo: AdminPhoto;
  number: number;
  onOpen: () => void;
  onChanged: (photo: AdminPhoto) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function toggleHidden() {
    setBusy(true);
    try {
      onChanged(await api.admin.gallery.updatePhoto(photo.id, { isHidden: !photo.isHidden }));
      toast(photo.isHidden ? 'Back on the site' : 'Photo hidden');
    } catch (failure) {
      toast(errorMessage(failure), 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-2 p-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Edit photo ${number}${photo.alt ? `: ${photo.alt}` : ''}`}
        className="relative block aspect-square w-full overflow-hidden rounded-xl"
      >
        <Image
          src={photo.thumbUrl}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1024px) 20vw, 50vw"
          className={photo.isHidden ? 'object-cover opacity-40' : 'object-cover'}
        />
      </button>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span>{photo.isHidden ? 'Hidden' : photo.tags.length > 0 ? `${photo.tags.length} tagged` : ''}</span>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => void toggleHidden()}
          aria-label={`${photo.isHidden ? 'Show' : 'Hide'} photo ${number}`}
        >
          {photo.isHidden ? 'Show' : 'Hide'}
        </Button>
      </div>
    </Card>
  );
}
