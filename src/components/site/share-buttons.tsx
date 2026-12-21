'use client';

import { useState } from 'react';
import { Button, ExternalButtonLink } from '@/components/ui/button';
import { shareMessage } from '@/lib/events';
import { countPage } from './visit-tracker';
import type { PublicEventSummary } from '@/types/api';

/** "Share to WhatsApp" first: that's where SNS guests invite their friends. */
export function ShareButtons({
  event,
  url,
}: {
  event: Pick<PublicEventSummary, 'title' | 'startsAt'>;
  url: string;
}) {
  const [copied, setCopied] = useState(false);
  const text = shareMessage(event, url);

  async function copyLink() {
    countPage('SHARE_CLICKED');
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this link:', url);
    }
  }

  async function nativeShare() {
    countPage('SHARE_CLICKED');
    try {
      await navigator.share({ title: event.title, text, url });
    } catch {
      // Cancelled by the user, or not supported: nothing to do.
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <ExternalButtonLink
        variant="whatsapp"
        size="sm"
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        onClick={() => countPage('SHARE_CLICKED')}
      >
        Share on WhatsApp
      </ExternalButtonLink>
      <Button variant="outline" size="sm" onClick={copyLink}>
        {copied ? 'Link copied ✓' : 'Copy link'}
      </Button>
      <Button variant="ghost" size="sm" onClick={nativeShare} className="sm:hidden">
        More…
      </Button>
    </div>
  );
}
