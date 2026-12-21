'use client';

/** Photo albums (one per party) and "please take my photo down" requests. */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Tabs } from '@/components/admin/tabs';
import { Alert, Badge, Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { photoCountText } from '@/lib/gallery';
import { formatLagosDate } from '@/lib/utils';
import type { AdminAlbumSummary } from '@/types/api';
import { RemovalRequests } from './removal-requests';

type Tab = 'albums' | 'removals';

export function GalleryAdmin() {
  const [tab, setTab] = useState<Tab>('albums');
  const gallery = useQuery({ queryKey: ['admin', 'gallery'], queryFn: api.admin.gallery.list });
  const waiting = gallery.data?.pendingRemovals ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Gallery</h1>
        <p className="text-sm">
          Every photo gets the SNS watermark, and its location details are removed, before it is stored.
        </p>
      </div>
      {gallery.isError ? <Alert tone="danger">{errorMessage(gallery.error)}</Alert> : null}
      <Tabs
        label="Gallery"
        tabs={[
          { id: 'albums', label: 'Albums' },
          { id: 'removals', label: waiting > 0 ? `Removal requests (${waiting})` : 'Removal requests' },
        ]}
        value={tab}
        onChange={setTab}
      >
        {tab === 'removals' ? (
          <RemovalRequests />
        ) : gallery.isPending ? (
          <p role="status">Loading…</p>
        ) : gallery.data?.albums.length === 0 ? (
          <p>Albums appear here once a party has started.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {gallery.data?.albums.map((album) => (
              <li key={album.eventId}>
                <AlbumRow album={album} />
              </li>
            ))}
          </ul>
        )}
      </Tabs>
    </div>
  );
}

function AlbumRow({ album }: { album: AdminAlbumSummary }) {
  return (
    <Link href={`/admin/gallery/${album.eventId}`} className="block">
      <Card className="flex flex-wrap items-center justify-between gap-3 hover:border-brand-pink">
        <div>
          <h2 className="text-lg font-bold text-brand-white">{album.title}</h2>
          <p className="text-sm">
            {formatLagosDate(album.startsAt)} · {photoCountText(album.photos)}
          </p>
        </div>
        {album.isPublished ? (
          <Badge tone="success">On the site</Badge>
        ) : (
          <Badge tone={album.photos > 0 ? 'warning' : 'neutral'}>
            {album.photos > 0 ? 'Not published' : 'Empty'}
          </Badge>
        )}
      </Card>
    </Link>
  );
}
