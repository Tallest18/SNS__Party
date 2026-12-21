import type { Metadata, Viewport } from 'next';
import { Bangers, Inter, Knewave, Permanent_Marker } from 'next/font/google';
import type { ReactNode } from 'react';
import { siteUrl } from '@/lib/site';
import { Providers } from './providers';
import './globals.css';

/**
 * Brush-style display face for big headlines (closest free match to the SNS flyer lettering).
 * globals.css points `--font-display` at it; the host can pick one of the other two in Settings → Look
 * (src/lib/theme.ts). Those two aren't preloaded, so a browser only downloads the one in use.
 */
const display = Knewave({ weight: '400', subsets: ['latin'], variable: '--font-knewave', display: 'swap' });
const marker = Permanent_Marker({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-marker',
  display: 'swap',
  preload: false,
});
const bangers = Bangers({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-bangers',
  display: 'swap',
  preload: false,
});
/** Clean, legible UI / body face. */
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'SNS · Sugar & Secrets', template: '%s · SNS' },
  description: 'Sugar & Secrets: themed house parties in Lagos. Get your tickets on the official SNS site.',
  // The default share image is src/app/opengraph-image.tsx; event pages use their flyer.
  openGraph: { type: 'website', siteName: 'SNS · Sugar & Secrets', locale: 'en_NG' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0b',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-NG"
      className={`${display.variable} ${marker.variable} ${bangers.variable} ${body.variable}`}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
