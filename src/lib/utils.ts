/**
 * Formatting helpers. Money from the API is ALWAYS integer kobo (₦1 = 100 kobo); dates are UTC
 * and always shown in Lagos time, whatever the viewer's device timezone.
 */
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const LAGOS_TIMEZONE = 'Africa/Lagos';
/** Lagos is UTC+1 all year (no daylight saving). */
const LAGOS_OFFSET = '+01:00';

/** 1500000 → "₦15,000"; 1500050 → "₦15,000.50". */
export function formatNaira(kobo: number): string {
  if (!Number.isSafeInteger(kobo)) throw new RangeError('Amounts must be integer kobo');
  const sign = kobo < 0 ? '-' : '';
  const abs = Math.abs(kobo);
  const naira = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const remainder = abs % 100;
  return remainder === 0 ? `${sign}₦${naira}` : `${sign}₦${naira}.${remainder.toString().padStart(2, '0')}`;
}

/** Admin price inputs are in naira; the API wants integer kobo. 5000 → 500000, 49.99 → 4999. */
export function nairaToKobo(naira: number): number {
  const kobo = Math.round(naira * 100);
  if (!Number.isSafeInteger(kobo)) throw new RangeError('Amount is too large');
  return kobo;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** "Sat 26 Dec 2026, 3:00 pm" in Lagos time. */
export function formatLagosDateTime(value: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(toDate(value));
}

/** "Saturday 19 December 2026" in Lagos time. */
export function formatLagosDate(value: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(toDate(value));
}

/** "Sat 19 Dec" in Lagos time (cards, WhatsApp messages). */
export function formatLagosShortDate(value: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(toDate(value));
}

/** "9:00 pm" in Lagos time. */
export function formatLagosClock(value: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(toDate(value));
}

/** "23:14" in Lagos time (scanner: "ALREADY USED at 23:14"). */
export function formatLagosTime(value: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(toDate(value));
}

/**
 * ISO instant → value for an <input type="datetime-local"> showing LAGOS wall-clock time, whatever
 * the admin's device timezone. "2026-12-19T20:00:00.000Z" → "2026-12-19T21:00".
 */
export function toLagosInputValue(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + 3_600_000).toISOString().slice(0, 16);
}

const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** <input type="datetime-local"> value read as LAGOS time → ISO with offset. "" → null. */
export function fromLagosInputValue(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (!LOCAL_INPUT.test(trimmed)) throw new RangeError('Use the date picker (YYYY-MM-DDTHH:MM)');
  const iso = `${trimmed}:00${LAGOS_OFFSET}`;
  if (Number.isNaN(new Date(iso).getTime())) throw new RangeError('That date does not exist');
  return iso;
}

/** Joins class names; later Tailwind classes win over earlier conflicting ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Seed/config placeholders like "[confirm with host]" must never be shown to guests. */
export function isPlaceholder(value: string | null | undefined): boolean {
  return !value || /^\[.*\]$/.test(value.trim());
}
