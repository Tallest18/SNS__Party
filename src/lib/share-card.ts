/**
 * Share cards and the status pack (Phase 5, spec §4.4). Pure helpers, unit-tested in
 * share-card.test.ts; the images themselves are drawn by the routes in src/app/share-card and
 * src/app/status-pack.
 *
 * A guest's share card is opened with the ticket's SHARE key (`k`), which the API only accepts for
 * the card data: it never opens the ticket or its QR, so a forwarded image link can't get anyone in.
 */
import { LAGOS_TIMEZONE } from './utils';

export const CARD_SIZES = {
  /** WhatsApp status and Instagram stories. */
  story: { width: 1080, height: 1920 },
  /** Matches the square flyers. */
  square: { width: 1080, height: 1080 },
} as const;
export type CardSize = keyof typeof CARD_SIZES;

export function isCardSize(value: string): value is CardSize {
  return value === 'story' || value === 'square';
}

export const SHARE_KEY_PATTERN = /^[A-Za-z0-9_-]{24}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isTicketId(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function isEventSlug(value: string): boolean {
  return value.length <= 120 && SLUG_PATTERN.test(value);
}

/** The image URL for a guest's card. `name` puts their first name on it (they choose). */
export function shareCardPath(
  ticketId: string,
  shareKey: string,
  size: CardSize,
  options: { name?: boolean } = {},
): string {
  const params = new URLSearchParams({ k: shareKey });
  if (options.name) params.set('name', '1');
  return `/share-card/${encodeURIComponent(ticketId)}/${size}?${params.toString()}`;
}

export function shareCardFileName(eventSlug: string, size: CardSize): string {
  return `sns-${eventSlug}-${size === 'story' ? 'status' : 'square'}.png`;
}

// ── Flyer sources (never an arbitrary URL: only our own /brand files or our Cloudinary) ──

const LOCAL_BRAND_FILE = /^\/brand\/([a-z0-9][a-z0-9-]*\.(?:jpe?g|png))$/;

/** "/brand/sns-wet-and-wild-flyer.jpg" → "sns-wet-and-wild-flyer.jpg" (null for anything else). */
export function localBrandFile(url: string): string | null {
  return LOCAL_BRAND_FILE.exec(url)?.[1] ?? null;
}

/**
 * A Cloudinary flyer as a JPEG no wider than `width` (the image renderer can't read WebP/AVIF).
 * Only https://res.cloudinary.com/<cloud>/image/upload/... is accepted, and only for `cloudName`
 * when one is configured.
 */
export function cloudinaryJpeg(url: string, width: number, cloudName?: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') return null;
  if (parsed.username || parsed.password || parsed.port) return null;
  const match = /^\/([a-z0-9_-]+)\/image\/upload\/(.+)$/i.exec(parsed.pathname);
  if (!match || (cloudName && match[1] !== cloudName)) return null;
  const transform = `f_jpg,q_80,c_limit,w_${Math.round(width)}`;
  return `https://res.cloudinary.com/${match[1]}/image/upload/${transform}/${match[2]}`;
}

// ── Countdown wording for the status pack ──

/** Calendar date in Lagos as YYYY-MM-DD. */
function lagosDay(value: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: LAGOS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value);
}

/** Whole calendar days (Lagos time) from `now` until the party starts. Negative once it's past. */
export function daysUntil(startsAt: Date | string, now: Date = new Date()): number {
  const start = Date.parse(lagosDay(new Date(startsAt)));
  const today = Date.parse(lagosDay(now));
  return Math.round((start - today) / 86_400_000);
}

/** "3 days to go", "Tomorrow night", "Tonight"; null once the party has started. */
export function countdownLabel(days: number): string | null {
  if (days < 0) return null;
  if (days === 0) return 'Tonight';
  if (days === 1) return 'Tomorrow night';
  if (days === 7) return 'One week to go';
  return `${days} days to go`;
}

/** `?days=` from the admin's status pack picker (0–60), else null (use the real date). */
export function parseDaysParam(value: string | null): number | null {
  if (value === null || !/^\d{1,2}$/.test(value)) return null;
  const days = Number(value);
  return days <= 60 ? days : null;
}

export const STATUS_PACK_KINDS = ['flyer', 'countdown', 'almost-gone'] as const;
export type StatusPackKind = (typeof STATUS_PACK_KINDS)[number];

export function isStatusPackKind(value: string): value is StatusPackKind {
  return (STATUS_PACK_KINDS as readonly string[]).includes(value);
}

export const STATUS_PACK_LABEL: Record<StatusPackKind, string> = {
  flyer: 'Flyer',
  countdown: 'Countdown',
  'almost-gone': 'Tickets almost gone',
};

export function statusPackPath(
  slug: string,
  kind: StatusPackKind,
  size: CardSize,
  days?: number | null,
): string {
  const query = kind === 'countdown' && days !== undefined && days !== null ? `?days=${days}` : '';
  return `/status-pack/${encodeURIComponent(slug)}/${kind}/${size}${query}`;
}

/** "SAT 20 DEC · 9PM" for the cards. */
export function cardDateLine(startsAt: Date | string): string {
  const date = new Date(startsAt);
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(date)
    .replace(':00', '')
    .replace(/\s/g, '');
  return `${day.replace(',', '')} · ${time}`.toUpperCase();
}

/** The link shown under the QR, without "https://" (it fits on one line). */
export function displayLink(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
