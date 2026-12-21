/** Photo gallery helpers (pure, unit-tested). */

/** The lightbox goes round: after the last photo comes the first. */
export function stepPhoto(index: number, step: number, length: number): number {
  return length === 0 ? 0 : (index + step + length) % length;
}

/** "Next page" photos after the ones on screen; a photo is never shown twice. */
export function appendPhotos<T extends { id: string }>(shown: T[], more: T[]): T[] {
  const seen = new Set(shown.map((p) => p.id));
  return [...shown, ...more.filter((p) => !seen.has(p.id))];
}

/** The message for "Share on WhatsApp". */
export function albumShareMessage(eventTitle: string, url: string): string {
  return `The photos from ${eventTitle} are up 📸 Find yours: ${url}`;
}

export function photoCountText(count: number): string {
  return count === 1 ? '1 photo' : `${count.toLocaleString('en-NG')} photos`;
}

// ── Uploading (admin) ──

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The largest size that fits in `maxSide`, keeping the shape. Small photos stay as they are. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function chunk<T>(list: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  return parts;
}
