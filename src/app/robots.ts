import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/scan', '/account', '/checkout', '/t/', '/u/', '/feedback/', '/e/*/checkout'],
    },
    sitemap: new URL('/sitemap.xml', siteUrl).toString(),
  };
}
