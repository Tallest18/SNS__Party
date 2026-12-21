'use client';

/**
 * "Tell your friends you're coming": the guest's share card for WhatsApp status (spec §4.4).
 *
 * - Two sizes: 1080×1920 (status / stories) and 1080×1080 (square, like the flyers).
 * - The first name goes on the card only if the guest ticks the box.
 * - On phones, "Share to WhatsApp" hands the image itself to the share sheet (Web Share API),
 *   so it goes straight into a status. Elsewhere it opens WhatsApp with the invite link, and the
 *   image can be downloaded.
 * - The card opens with the ticket's SHARE key, which can't open the ticket or its QR.
 */
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/input';
import { api } from '@/lib/api';
import { CARD_SIZES, shareCardFileName, shareCardPath, type CardSize } from '@/lib/share-card';
import { cn } from '@/lib/utils';

const SIZE_LABEL: Record<CardSize, string> = { story: 'Status (tall)', square: 'Square' };

export function ShareCardPanel({
  ticketId,
  shareKey,
  eventSlug,
  className,
}: {
  ticketId: string;
  shareKey: string;
  eventSlug: string;
  className?: string;
}) {
  const [size, setSize] = useState<CardSize>('story');
  const [withName, setWithName] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const src = shareCardPath(ticketId, shareKey, size, { name: withName });
  const fileName = shareCardFileName(eventSlug, size);

  const card = useQuery({
    queryKey: ['share-card', ticketId, shareKey],
    queryFn: () => api.shareCard(ticketId, shareKey),
    staleTime: 5 * 60_000,
    retry: false,
  });

  // Fetched ahead of the tap: phones only allow the share sheet straight after a tap.
  const image = useQuery({
    queryKey: ['share-card-image', src],
    queryFn: async () => {
      const response = await fetch(src);
      if (!response.ok) throw new Error('share card image failed');
      return new File([await response.blob()], fileName, { type: 'image/png' });
    },
    staleTime: 10 * 60_000,
    retry: 1,
  });

  if (card.isError) return null; // The ticket can't be shared (e.g. it was transferred).

  const link = card.data?.link ?? null;
  const text = card.data ? `${card.data.headline}. Get your ticket: ${card.data.link}` : '';

  async function shareImage() {
    setNote(null);
    const file = image.data;
    if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return; // closed the sheet
      }
    }
    // No image sharing here (most desktops): WhatsApp with the invite link instead.
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setNote('Download the image to add it to your WhatsApp status.');
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy your invite link:', link);
    }
  }

  const { width, height } = CARD_SIZES[size];
  return (
    <Card className={cn('flex flex-col gap-4', className)}>
      <div>
        <h2 className="text-xl font-bold text-brand-white">Post it on your status</h2>
        <p className="text-sm">
          Your card has your own invite link and QR. Friends who buy through it count towards your rewards.
        </p>
      </div>
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="mx-auto w-48 shrink-0 sm:mx-0">
          {/* A plain <img>: the card is already a sized PNG, and next/image would need its query string allow-listed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={src}
            src={src}
            alt="Your share card"
            width={width}
            height={height}
            className="h-auto w-full rounded-xl border border-brand-border bg-brand-surface-raised"
          />
        </div>
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex gap-2" role="group" aria-label="Card size">
            {(Object.keys(SIZE_LABEL) as CardSize[]).map((option) => (
              <Button
                key={option}
                size="sm"
                variant={option === size ? 'secondary' : 'outline'}
                aria-pressed={option === size}
                onClick={() => setSize(option)}
              >
                {SIZE_LABEL[option]}
              </Button>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm">
            <Checkbox checked={withName} onChange={(e) => setWithName(e.target.checked)} />
            Put my first name on it
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="whatsapp" size="sm" onClick={() => void shareImage()} disabled={!card.data}>
              Share to WhatsApp
            </Button>
            <a
              href={src}
              download={fileName}
              className="inline-flex h-9 items-center rounded-full border border-brand-border px-4 text-sm font-semibold text-brand-white hover:border-brand-pink"
            >
              Download
            </a>
            <Button variant="outline" size="sm" onClick={() => void copyLink()} disabled={!link}>
              {copied ? 'Link copied ✓' : 'Copy link'}
            </Button>
          </div>
          {note ? (
            <p role="status" className="text-sm">
              {note}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
