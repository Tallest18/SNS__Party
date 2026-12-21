/**
 * Images for the share cards and status pack, as data URIs for ImageResponse. SERVER ONLY (route
 * handlers): it reads files from public/brand and fetches flyers from Cloudinary.
 *
 * Nothing here fetches an arbitrary URL: a flyer is either one of our own /brand files or a
 * res.cloudinary.com image (the API already checked it is ours). A flyer that can't be loaded
 * in time is left out and the card is drawn on the brand background instead.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import QRCode from 'qrcode';
import { brandHex } from './brand';
import { cloudinaryJpeg, localBrandFile } from './share-card';

const BRAND_DIR = join(process.cwd(), 'public', 'brand');
const MAX_FLYER_BYTES = 6 * 1024 * 1024;

function dataUri(bytes: Buffer | Uint8Array, mime: string): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
}

let wordmark: Promise<string | null> | null = null;

/** The SNS wordmark (public/brand/sns-wordmark.svg). */
export function wordmarkDataUri(): Promise<string | null> {
  wordmark ??= readFile(join(BRAND_DIR, 'sns-wordmark.svg'))
    .then((bytes) => dataUri(bytes, 'image/svg+xml'))
    .catch(() => null);
  return wordmark;
}

/** The party's flyer as a JPEG/PNG data URI no wider than `width`, or null. */
export async function flyerDataUri(url: string | null | undefined, width: number): Promise<string | null> {
  if (!url) return null;
  const local = localBrandFile(url);
  if (local) {
    try {
      const bytes = await readFile(join(BRAND_DIR, local));
      return dataUri(bytes, local.endsWith('.png') ? 'image/png' : 'image/jpeg');
    } catch {
      return null;
    }
  }
  const remote = cloudinaryJpeg(url, width);
  if (!remote) return null;
  try {
    const response = await fetch(remote, { signal: AbortSignal.timeout(5_000), redirect: 'error' });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(jpeg|png)$/.test(type)) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > MAX_FLYER_BYTES) return null;
    return dataUri(bytes, type);
  } catch {
    return null;
  }
}

/** A QR code for `text` as an SVG data URI (dark on white, so any camera reads it). */
export async function qrDataUri(text: string): Promise<string> {
  const svg = await QRCode.toString(text, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: brandHex.black, light: brandHex.white },
  });
  return dataUri(Buffer.from(svg), 'image/svg+xml');
}
