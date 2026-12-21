import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Door scanner',
  description: 'SNS door check-in for staff.',
  manifest: '/scan.webmanifest',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'SNS Door', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0b',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function ScanLayout({ children }: { children: ReactNode }) {
  return children;
}
