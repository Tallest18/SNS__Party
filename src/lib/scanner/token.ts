/**
 * Offline check of an SNS ticket QR, the same rules as backend/src/lib/ticket-token.ts:
 *
 *   "S1." + base64url(42-byte payload) + "." + base64url(Ed25519 signature)
 *   payload: format version (1), kind (0 static / 1 rotating), ticket id (16), event id (16),
 *            token version (uint32 BE), 30-second step (uint32 BE; 0 for static)
 *
 * The phone only holds the PUBLIC key, so it can tell our QR codes from fakes but can never make one.
 * A good signature is not enough to let someone in: the caller still checks the event, the ticket
 * list and the token version (see offline.ts), and the server re-checks everything when it syncs.
 */
import { verifyAsync } from '@noble/ed25519';

const PREFIX = 'S1.';
const FORMAT_VERSION = 1;
const PAYLOAD_BYTES = 42;
const SIGNATURE_BYTES = 64;
const MAX_TOKEN_LENGTH = 300;
/** Same as the API: the current 30-second step and one either side. */
const STEP_TOLERANCE = 1;

export interface TicketClaims {
  ticketId: string;
  eventId: string;
  tokenVersion: number;
  kind: 'static' | 'rotating';
  step: number;
}

export type TokenCheck = { ok: true; claims: TicketClaims } | { ok: false; reason: 'SIGNATURE' | 'STALE' };

const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** base64 or base64url → bytes (null if it isn't). */
export function decodeBase64(text: string): Uint8Array | null {
  const standard = text.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(standard)) return null;
  const padded = standard.padEnd(Math.ceil(standard.length / 4) * 4, '=');
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function uint32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false);
}

/** Cheap shape test, so a random QR (Wi-Fi, a link) is turned away without any crypto or network. */
export function looksLikeTicketToken(text: string): boolean {
  return text.length <= MAX_TOKEN_LENGTH && /^S1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(text);
}

export function currentStep(now: number, stepSeconds = 30): number {
  return Math.floor(now / 1000 / stepSeconds);
}

/** Checks the signature and, for rotating QRs, that it hasn't expired. Never throws. */
export async function checkTicketToken(
  token: string,
  publicKey: Uint8Array,
  options: { now?: number; stepSeconds?: number } = {},
): Promise<TokenCheck> {
  const bad = { ok: false, reason: 'SIGNATURE' } as const;
  if (!looksLikeTicketToken(token)) return bad;
  const [payloadPart, signaturePart] = token.slice(PREFIX.length).split('.') as [string, string];
  if (!BASE64URL.test(payloadPart) || !BASE64URL.test(signaturePart)) return bad;
  const payload = decodeBase64(payloadPart);
  const signature = decodeBase64(signaturePart);
  if (payload?.length !== PAYLOAD_BYTES || signature?.length !== SIGNATURE_BYTES) return bad;
  if (publicKey.length !== 32) return bad;
  try {
    // zip215: false = strict RFC 8032 checks, like the API (OpenSSL).
    if (!(await verifyAsync(signature, payload, publicKey, { zip215: false }))) return bad;
  } catch {
    return bad;
  }
  if (payload[0] !== FORMAT_VERSION) return bad;
  const kindByte = payload[1] ?? 255;
  if (kindByte > 1) return bad;
  const kind = kindByte === 1 ? 'rotating' : 'static';
  const step = uint32(payload, 38);
  if (kind === 'static' && step !== 0) return bad;
  if (kind === 'rotating') {
    const now = currentStep(options.now ?? Date.now(), options.stepSeconds ?? 30);
    if (Math.abs(now - step) > STEP_TOLERANCE) return { ok: false, reason: 'STALE' };
  }
  return {
    ok: true,
    claims: {
      ticketId: toUuid(payload.subarray(2, 18)),
      eventId: toUuid(payload.subarray(18, 34)),
      tokenVersion: uint32(payload, 34),
      kind,
      step,
    },
  };
}

/**
 * The offline ticket list never holds ticket ids, only HMAC-SHA256(salt, id) cut to 22 characters
 * (backend scan.service.ts manifestHash). The salt is new on every download.
 */
export async function manifestHash(salt: string, ticketId: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(ticketId)));
  return encodeBase64Url(mac).slice(0, 22);
}
