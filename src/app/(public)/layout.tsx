import type { ReactNode } from 'react';
import { SiteFooter, SiteHeader, WhatsAppFloat } from '@/components/site/site-chrome';
import { VisitTracker } from '@/components/site/visit-tracker';
import { getSiteInfo } from '@/lib/public-data';
import { themeStyle } from '@/lib/theme';

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const site = await getSiteInfo();
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip" style={themeStyle(site.theme)}>
      {/* Pink / blue glow accents from the flyers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 -z-10 size-[28rem] rounded-full bg-brand-pink/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-[30rem] -z-10 size-[24rem] rounded-full bg-brand-blue/20 blur-3xl"
      />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand-white focus:px-4 focus:py-2 focus:text-brand-black"
      >
        Skip to content
      </a>
      <VisitTracker />
      <SiteHeader logo={site.theme?.logo ?? null} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter whatsappNumber={site.whatsappNumber} instagramUrl={site.instagramUrl} />
      {site.whatsappNumber ? <WhatsAppFloat number={site.whatsappNumber} /> : null}
    </div>
  );
}
