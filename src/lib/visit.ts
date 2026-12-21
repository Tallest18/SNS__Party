/**
 * Where this visit came from, remembered for the tab so checkout can report it (Section 4.8).
 *
 * - `?utm_*` tags come from the links the host shares (WhatsApp status, Instagram bio).
 * - `?m=<id>` is in broadcast links. The page reports it to the API as a click and gets the
 *   campaign back, so there is no redirect in between.
 * Nothing here identifies a person, and nothing is kept after the tab closes.
 */
import type { Utm } from '@/types/api';
import { readUtm } from './checkout';

const UTM_KEY = 'sns-utm';
const CLICK_ID = /^[A-Za-z0-9_-]{22}$/;

export function broadcastClickId(search: string): string | null {
  const value = new URLSearchParams(search).get('m');
  return value && CLICK_ID.test(value) ? value : null;
}

/** The same address without `?m=`, so a forwarded link doesn't count as that person's click. */
export function withoutClickId(href: string): string {
  const url = new URL(href);
  url.searchParams.delete('m');
  return url.pathname + url.search + url.hash;
}

export function rememberUtm(storage: Storage, utm: Utm | undefined): void {
  if (!utm || Object.keys(utm).length === 0) return;
  try {
    storage.setItem(UTM_KEY, JSON.stringify(utm));
  } catch {
    // Private mode: the sale just shows as "direct".
  }
}

/** What checkout sends: tags in the address win, then what this tab remembered. */
export function currentUtm(storage: Storage, search: string): Utm | undefined {
  const fromUrl = readUtm(new URLSearchParams(search));
  if (fromUrl) return fromUrl;
  try {
    const saved: unknown = JSON.parse(storage.getItem(UTM_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return undefined;
    const params = new URLSearchParams();
    for (const key of ['source', 'medium', 'campaign'] as const) {
      const value = (saved as Record<string, unknown>)[key];
      if (typeof value === 'string') params.set(`utm_${key}`, value);
    }
    return readUtm(params);
  } catch {
    return undefined;
  }
}

// ── Page views for the host's funnel (Phase 8) ──
//
// - A visit is one tab session: a random id kept in sessionStorage, gone when the tab closes.
//   No cookie, no name, no number. The API stores only a keyed hash of the id.
// - Only the public pages below are reported. Pages whose address holds a key (ticket links,
//   feedback and unsubscribe links) never are.
// - Nothing is sent when the browser asks not to be tracked (Do Not Track / Global Privacy Control).

const VISIT_KEY = 'sns-visit';
const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
/** Mirrors TRACKED_PATH in backend/src/modules/analytics/analytics.schema.ts. */
const TRACKED_PATH = new RegExp(
  `^/(?:|events|past|gallery|gallery/${SLUG}|about|partner|privacy|verify|e/${SLUG}|e/${SLUG}/checkout)$`,
);

export interface Visit {
  id: string;
  referrerHost?: string;
}

export function isTrackedPath(path: string): boolean {
  return TRACKED_PATH.test(path);
}

export function trackingAllowed(nav: {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}): boolean {
  return nav.doNotTrack !== '1' && nav.globalPrivacyControl !== true;
}

/** The site or app a visit came from: "l.instagram.com", or "com.whatsapp" for WhatsApp on Android. */
export function referrerHostOf(referrer: string, ownHost: string): string | undefined {
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return host && host !== ownHost.toLowerCase() && /^[a-z0-9.-]{1,120}$/.test(host) ? host : undefined;
  } catch {
    return undefined;
  }
}

function randomVisitId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** This tab's visit: made on the first page, with where it came from; the same on every later page. */
export function currentVisit(
  storage: Storage,
  referrer: string,
  ownHost: string,
  makeId: () => string = randomVisitId,
): Visit | null {
  try {
    const saved: unknown = JSON.parse(storage.getItem(VISIT_KEY) ?? 'null');
    if (saved && typeof saved === 'object' && typeof (saved as Visit).id === 'string') {
      const { id, referrerHost } = saved as Visit;
      if (/^[A-Za-z0-9_-]{16,40}$/.test(id)) return { id, ...(referrerHost ? { referrerHost } : {}) };
    }
    const host = referrerHostOf(referrer, ownHost);
    const visit: Visit = { id: makeId(), ...(host ? { referrerHost: host } : {}) };
    storage.setItem(VISIT_KEY, JSON.stringify(visit));
    return visit;
  } catch {
    return null; // private mode or storage blocked: the visit simply isn't counted
  }
}
