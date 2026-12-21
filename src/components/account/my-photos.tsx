'use client';

/** Photos the guest is tagged in, from every party, and where to look for more. */
import { PhotoGrid } from '@/components/gallery/photo-grid';
import { useMyPhotos } from '@/components/gallery/use-my-photos';
import { Button, ButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { errorMessage } from '@/lib/error-message';

export function MyPhotos() {
  const { query, setTagged, busy } = useMyPhotos(true);
  if (query.isPending) return <p role="status">Loading your photos…</p>;
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  const { photos, parties } = query.data;

  return (
    <div className="flex flex-col gap-8">
      {photos.length === 0 ? (
        <Card className="flex flex-col items-start gap-3">
          <p>
            No photos of you yet. Open a party below, find yourself, and tap “That&apos;s me”. When we tag
            you, we tell you on WhatsApp.
          </p>
          {parties.length === 0 ? <ButtonLink href="/gallery">See all photos</ButtonLink> : null}
        </Card>
      ) : (
        <PhotoGrid
          photos={photos}
          actions={(photo) => (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setTagged({ photoId: photo.id, me: false })}
            >
              That&apos;s not me
            </Button>
          )}
        />
      )}
      {parties.length > 0 ? (
        <section aria-labelledby="my-parties">
          <h2 id="my-parties" className="text-xl font-bold text-brand-white">
            Look for more
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {parties.map((party) => (
              <li key={party.slug}>
                <ButtonLink href={`/gallery/${party.slug}`} size="sm" variant="outline">
                  {party.title}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
