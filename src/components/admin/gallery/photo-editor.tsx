'use client';

/** One photo: who is in it, its description, hide or delete. Made for tagging one after another. */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import type { AdminPhoto } from '@/types/api';

interface DetailsProps {
  eventId: string;
  photo: AdminPhoto;
  onChanged: (photo: AdminPhoto) => void;
  onDeleted: (id: string) => void;
}

export function PhotoEditor({
  position,
  onStep,
  onClose,
  ...details
}: DetailsProps & {
  position: string;
  onStep: (step: 1 | -1) => void;
  onClose: () => void;
}) {
  const { photo } = details;
  return (
    <Modal title={`Photo ${position}`} onClose={onClose}>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Image
            src={photo.thumbUrl}
            alt={photo.alt ?? 'Party photo'}
            width={480}
            height={480}
            unoptimized
            className="w-full rounded-xl object-contain"
          />
          <div className="flex justify-between gap-2">
            <Button size="sm" variant="outline" onClick={() => onStep(-1)}>
              ← Previous
            </Button>
            <Button size="sm" variant="outline" onClick={() => onStep(1)}>
              Next →
            </Button>
          </div>
        </div>
        <Details key={photo.id} {...details} />
      </div>
    </Modal>
  );
}

function Details({ eventId, photo, onChanged, onDeleted }: DetailsProps) {
  const toast = useToast();
  const [alt, setAlt] = useState(photo.alt ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function attempt(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="font-bold text-brand-white">Who is in it</h3>
        {photo.tags.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {photo.tags.map((tag) => (
              <li
                key={tag.contactId}
                className="flex items-center gap-1 rounded-full border border-brand-border py-1 pl-3 pr-1 text-sm"
              >
                <span>
                  <span className="text-brand-white">{tag.name}</span>
                  {tag.source === 'SELF' ? ' (tagged themselves)' : ''}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Remove the tag of ${tag.name}`}
                  onClick={() =>
                    void attempt(async () =>
                      onChanged(await api.admin.gallery.untag(photo.id, tag.contactId)),
                    )
                  }
                  className="size-7 rounded-full text-brand-grey hover:text-brand-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <GuestPicker
          eventId={eventId}
          tagged={photo.tags.map((t) => t.contactId)}
          disabled={busy}
          onPick={(contactId) =>
            attempt(async () => onChanged(await api.admin.gallery.tag(photo.id, contactId)))
          }
        />
      </div>

      <form
        className="flex flex-col items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void attempt(async () => {
            onChanged(await api.admin.gallery.updatePhoto(photo.id, { alt: alt.trim() || null }));
            toast('Description saved');
          });
        }}
      >
        <Field
          label="Description (optional)"
          hint="Read out by screen readers, like “Friends by the pool”."
          className="w-full"
        >
          <Input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} />
        </Field>
        <Button type="submit" size="sm" variant="outline" disabled={busy || alt.trim() === (photo.alt ?? '')}>
          Save description
        </Button>
      </form>

      {photo.isHidden ? (
        <Alert tone="warning">Hidden{photo.hiddenReason ? `: ${photo.hiddenReason}` : ''}.</Alert>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() =>
            void attempt(async () =>
              onChanged(await api.admin.gallery.updatePhoto(photo.id, { isHidden: !photo.isHidden })),
            )
          }
        >
          {photo.isHidden ? 'Show on the site' : 'Hide from the site'}
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={() => {
            if (!window.confirm('Delete this photo for good? This cannot be undone.')) return;
            void attempt(async () => {
              await api.admin.gallery.deletePhoto(photo.id);
              toast('Photo deleted');
              onDeleted(photo.id);
            });
          }}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}

/** Only people who had a ticket for this party can be found and tagged. */
function GuestPicker({
  eventId,
  tagged,
  disabled,
  onPick,
}: {
  eventId: string;
  tagged: string[];
  disabled: boolean;
  onPick: (contactId: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const searching = query.length >= 2;
  const guests = useQuery({
    queryKey: ['admin', 'gallery', 'guests', eventId, query],
    queryFn: ({ signal }) => api.admin.gallery.guests(eventId, query, signal),
    enabled: searching,
    placeholderData: keepPreviousData,
  });
  const options = searching ? (guests.data ?? []).filter((g) => !tagged.includes(g.id)) : [];

  return (
    <div className="mt-3">
      <Field label="Tag a guest" hint="Name or number, from this party's guest list.">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off" />
      </Field>
      {guests.isError ? <Alert tone="danger">{errorMessage(guests.error)}</Alert> : null}
      {searching && guests.data && options.length === 0 ? (
        <p role="status" className="mt-2 text-sm">
          Nobody else on the guest list matches.
        </p>
      ) : null}
      <ul className="mt-2 flex flex-col gap-1">
        {options.map((guest) => (
          <li key={guest.id}>
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled}
              className="w-full justify-start"
              onClick={async () => {
                await onPick(guest.id);
                setText('');
                setQuery('');
              }}
            >
              + {guest.name} {guest.phone ? <span className="text-brand-grey">{guest.phone}</span> : null}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
