import type { MetadataRoute } from 'next';
import { getAlbums, getEvents } from '@/lib/public-data';
import { siteUrl } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = (path: string) => new URL(path, siteUrl).toString();
  const [events, albums] = await Promise.all([getEvents('all'), getAlbums()]);
  return [
    { url: url('/'), changeFrequency: 'daily', priority: 1 },
    { url: url('/events'), changeFrequency: 'daily', priority: 0.9 },
    { url: url('/past'), changeFrequency: 'weekly', priority: 0.5 },
    { url: url('/gallery'), changeFrequency: 'weekly', priority: 0.6 },
    { url: url('/partner'), changeFrequency: 'yearly', priority: 0.4 },
    { url: url('/about'), changeFrequency: 'monthly', priority: 0.4 },
    { url: url('/verify'), changeFrequency: 'yearly', priority: 0.3 },
    { url: url('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
    ...(events ?? []).map((event) => ({
      url: url(`/e/${event.slug}`),
      lastModified: new Date(),
      changeFrequency: event.status === 'PAST' ? ('yearly' as const) : ('daily' as const),
      priority: event.status === 'PAST' ? 0.3 : 0.8,
    })),
    ...(albums ?? []).map((album) => ({
      url: url(`/gallery/${album.slug}`),
      changeFrequency: 'monthly' as const,
      priority: 0.4,
    })),
  ];
}
