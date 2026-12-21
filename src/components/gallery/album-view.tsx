'use client';

/**
 * A party's photos. Everyone can look and download. Guests who sign in with their WhatsApp number
 * can tag themselves ("That's me") at parties they had a ticket for, and see only their own photos
 * (`?mine=1`, which is also where the "your photos are up" message leads).
 */
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button, ButtonLink, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { albumShareMessage, appendPhotos } from '@/lib/gallery';
import { signInLink, useContact } from '@/lib/use-contact';
import type { PublicAlbum, PublicPhoto } from '@/types/api';
import { PhotoGrid } from './photo-grid';
import { useMyPhotos } from './use-my-photos';

export function AlbumView({ album, shareUrl }: { album: PublicAlbum; shareUrl: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const mineOnly = useSearchParams().get('mine') === '1';
  const [photos, setPhotos] = useState(album.photos);
  const [cursor, setCursor] = useState(album.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contact = useContact();
  const signedIn = Boolean(contact.data);
  const mine = useMyPhotos(signedIn);
  const myPhotos = (mine.query.data?.photos ?? []).filter((p) => p.party.slug === album.slug);
  const tagged = new Set(myPhotos.map((p) => p.id));
  const wasThere = mine.query.data?.parties.some((p) => p.slug === album.slug) ?? false;

  async function loadMore() {
    if (!cursor) return;
    setLoading(true);
    setError(null);
    try {
      const next = await api.public.morePhotos(album.slug, cursor);
      setPhotos((shown) => appendPhotos(shown, next.photos));
      setCursor(next.nextCursor);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setLoading(false);
    }
  }

  const actions = (photo: PublicPhoto) => {
    if (tagged.has(photo.id)) {
      return (
        <Button
          size="sm"
          variant="outline"
          disabled={mine.busy}
          onClick={() => mine.setTagged({ photoId: photo.id, me: false })}
        >
          That&apos;s not me
        </Button>
      );
    }
    if (signedIn) {
      return wasThere ? (
        <Button
          size="sm"
          variant="secondary"
          disabled={mine.busy}
          onClick={() => mine.setTagged({ photoId: photo.id, me: true })}
        >
          That&apos;s me
        </Button>
      ) : null;
    }
    return (
      <ButtonLink size="sm" variant="secondary" href={signInLink(pathname)}>
        Sign in to tag yourself
      </ButtonLink>
    );
  };

  const show = (which: 'all' | 'mine') =>
    router.replace(which === 'mine' ? `${pathname}?mine=1` : pathname, { scroll: false });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={mineOnly ? 'outline' : 'secondary'}
          aria-pressed={!mineOnly}
          onClick={() => show('all')}
        >
          All photos
        </Button>
        <Button
          size="sm"
          variant={mineOnly ? 'secondary' : 'outline'}
          aria-pressed={mineOnly}
          onClick={() => show('mine')}
        >
          Find my photos
        </Button>
        <ExternalButtonLink
          size="sm"
          variant="whatsapp"
          href={`https://wa.me/?text=${encodeURIComponent(albumShareMessage(album.eventTitle, shareUrl))}`}
        >
          Share on WhatsApp
        </ExternalButtonLink>
      </div>

      {mineOnly ? (
        contact.isPending || (signedIn && mine.query.isPending) ? (
          <p role="status">Looking for your photos…</p>
        ) : !signedIn ? (
          <Card className="flex flex-col items-start gap-3">
            <p>
              Sign in with the WhatsApp number on your ticket to see the photos you&apos;re tagged in. We send
              you a code; there is no password.
            </p>
            <ButtonLink href={signInLink(`${pathname}?mine=1`)}>Sign in</ButtonLink>
          </Card>
        ) : mine.query.isError ? (
          <Alert tone="danger">{errorMessage(mine.query.error)}</Alert>
        ) : myPhotos.length === 0 ? (
          <Card className="flex flex-col items-start gap-3">
            <p>
              No photos of you here yet.{' '}
              {wasThere
                ? 'Open a photo you’re in and tap “That’s me” to keep it here.'
                : 'You can tag yourself in photos of parties you had a ticket for.'}
            </p>
            <Button size="sm" variant="outline" onClick={() => show('all')}>
              Browse all photos
            </Button>
          </Card>
        ) : (
          <PhotoGrid key="mine" photos={myPhotos} actions={actions} />
        )
      ) : (
        <>
          <PhotoGrid key="all" photos={photos} actions={actions} marked={tagged} />
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {cursor ? (
            <Button
              variant="outline"
              className="self-center"
              onClick={() => void loadMore()}
              disabled={loading}
            >
              {loading ? 'Loading…' : `Show more (${album.photoCount - photos.length} left)`}
            </Button>
          ) : null}
        </>
      )}

      <p className="text-sm">
        Don&apos;t want to be in a photo? Open it and tap “Remove this photo”. You don&apos;t have to say why.
      </p>
    </div>
  );
}
