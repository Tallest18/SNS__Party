'use client';

/**
 * Flyer upload: the file goes straight from the browser to Cloudinary with a one-off signature
 * from our API, then the API re-checks the image before attaching it (Section 3A.4).
 */
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { flyerSize } from '@/lib/events';
import type { AdminEvent } from '@/types/api';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;

export function FlyerUpload({ event, onChanged }: { event: AdminEvent; onChanged: () => Promise<unknown> }) {
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState(event.flyer?.alt ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    setError(null);
    if (!file) return setError('Choose an image first.');
    if (!ACCEPTED.includes(file.type)) return setError('Flyers must be JPG, PNG or WebP images.');
    if (file.size > MAX_BYTES) return setError('Flyers must be 10 MB or smaller.');
    if (alt.trim().length < 5) return setError('Describe the flyer in a few words (for screen readers).');
    setBusy(true);
    try {
      const uploaded = await api.admin.media.uploadFlyer(file);
      await api.admin.events.update(event.id, { flyer: { publicId: uploaded.publicId, alt: alt.trim() } });
      setFile(null);
      await onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveAltOnly() {
    if (!event.flyer) return;
    setError(null);
    setBusy(true);
    try {
      const flyer = event.flyer.publicId
        ? { publicId: event.flyer.publicId, alt: alt.trim() }
        : { url: event.flyer.url, alt: alt.trim(), ...flyerSize(event.flyer) };
      await api.admin.events.update(event.id, { flyer });
      await onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function removeFlyer() {
    if (!window.confirm('Remove the flyer from this event?')) return;
    setBusy(true);
    try {
      await api.admin.events.update(event.id, { flyer: null });
      await onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold text-brand-white">Flyer</h2>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {event.flyer ? (
        <Image
          src={event.flyer.url}
          alt={event.flyer.alt}
          {...flyerSize(event.flyer)}
          sizes="320px"
          className="h-auto w-full max-w-xs rounded-xl border border-brand-border object-contain"
        />
      ) : (
        <p>No flyer yet. Square (1:1) or portrait (4:5) images look best; they are never cropped.</p>
      )}
      <Field
        label="Describe the flyer"
        hint="Read out by screen readers, e.g. the title, date and prices on it."
      >
        <Input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} />
      </Field>
      <Field
        label={event.flyer ? 'Replace with a new image' : 'Upload an image'}
        hint="JPG, PNG or WebP, up to 10 MB."
      >
        <Input
          type="file"
          accept={ACCEPTED.join(',')}
          className="h-auto py-2"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button onClick={upload} disabled={busy || !file}>
          {busy ? 'Working…' : 'Upload flyer'}
        </Button>
        {event.flyer ? (
          <>
            <Button variant="outline" onClick={saveAltOnly} disabled={busy || alt.trim() === event.flyer.alt}>
              Save description
            </Button>
            <Button variant="danger" onClick={removeFlyer} disabled={busy}>
              Remove
            </Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}
