/**
 * Server-side loaders for the public pages. Everything goes through `api` (the only module that
 * calls the backend). If the API is briefly unreachable the pages still render (with a friendly
 * message) instead of failing, and Next re-fetches on the next revalidation.
 * Import from Server Components only (it holds no secrets, but it's not meant for the browser).
 */
import { cache } from 'react';
import type {
  PublicAlbum,
  PublicAlbumSummary,
  PublicEventDetail,
  PublicEventSummary,
  PublicSite,
  PublicSponsor,
  PublicTestimonial,
  SiteTheme,
} from '@/types/api';
import { ApiError, api } from './api';
import { whatsappNumber as envWhatsappNumber } from './site';

export interface SiteInfo {
  whatsappNumber: string | null;
  instagramUrl: string | null;
  tagline: string | null;
  /** Online checkout (Paystack) is live; otherwise "Get tickets" opens WhatsApp. */
  checkoutEnabled: boolean;
  checkoutTestMode: boolean;
  rewardsEnabled: boolean;
  /** The host's colours, headline font and logo (null = the default look). */
  theme: SiteTheme | null;
  sponsors: PublicSponsor[];
}

export const getSiteInfo = cache(async (): Promise<SiteInfo> => {
  let site: PublicSite | null = null;
  try {
    site = await api.public.site();
  } catch {
    site = null;
  }
  return {
    whatsappNumber: site?.whatsappNumber ?? (envWhatsappNumber || null),
    instagramUrl: site?.instagramUrl ?? null,
    tagline: site?.tagline ?? null,
    checkoutEnabled: site?.checkout?.enabled ?? false,
    checkoutTestMode: site?.checkout?.testMode ?? false,
    rewardsEnabled: site?.rewards?.enabled ?? false,
    theme: site?.theme ?? null,
    sponsors: site?.sponsors ?? [],
  };
});

/** null = the API could not be reached (show "try again" rather than "no events"). */
export const getEvents = cache(
  async (scope: 'upcoming' | 'past' | 'all'): Promise<PublicEventSummary[] | null> => {
    try {
      return await api.public.events(scope);
    } catch {
      return null;
    }
  },
);

/** null = no such public event (drafts and bad slugs too). Other failures throw to error.tsx. */
export const getEvent = cache(async (slug: string): Promise<PublicEventDetail | null> => {
  try {
    return await api.public.event(slug);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
});

/** null = the API could not be reached. */
export const getAlbums = cache(async (): Promise<PublicAlbumSummary[] | null> => {
  try {
    return await api.public.albums();
  } catch {
    return null;
  }
});

/** null = no published photos for this party. */
export const getAlbum = cache(async (slug: string): Promise<PublicAlbum | null> => {
  try {
    return await api.public.album(slug);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
});

/** Approved comments for the home page. Nothing to show and "API is down" look the same there. */
export const getTestimonials = cache(async (): Promise<PublicTestimonial[]> => {
  try {
    return await api.public.testimonials();
  } catch {
    return [];
  }
});
