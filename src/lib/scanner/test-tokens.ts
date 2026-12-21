/**
 * Test helper: makes QR tokens exactly like the API (backend/src/lib/ticket-token.ts), with Node's
 * own Ed25519, so the browser code is checked against an independent implementation.
 */
import { createHmac, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';

export function testKeys(): { privateKey: KeyObject; publicKeyBase64: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const der = publicKey.export({ format: 'der', type: 'spki' });
  return { privateKey, publicKeyBase64: der.subarray(-32).toString('base64') };
}

export function makeToken(
  privateKey: KeyObject,
  ticket: { id: string; eventId: string; tokenVersion: number },
  options: { kind?: 'static' | 'rotating'; now?: number; formatVersion?: number; step?: number } = {},
): string {
  const payload = Buffer.alloc(42);
  payload.writeUInt8(options.formatVersion ?? 1, 0);
  payload.writeUInt8(options.kind === 'rotating' ? 1 : 0, 1);
  Buffer.from(ticket.id.replace(/-/g, ''), 'hex').copy(payload, 2);
  Buffer.from(ticket.eventId.replace(/-/g, ''), 'hex').copy(payload, 18);
  payload.writeUInt32BE(ticket.tokenVersion, 34);
  const step =
    options.step ?? (options.kind === 'rotating' ? Math.floor((options.now ?? Date.now()) / 30_000) : 0);
  payload.writeUInt32BE(step, 38);
  const signature = sign(null, payload, privateKey);
  return `S1.${payload.toString('base64url')}.${signature.toString('base64url')}`;
}

/** backend scan.service.ts manifestHash. */
export function nodeManifestHash(salt: string, ticketId: string): string {
  return createHmac('sha256', salt).update(ticketId).digest('base64url').slice(0, 22);
}
