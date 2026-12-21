import { describe, expect, it } from 'vitest';
import { makeToken, nodeManifestHash, testKeys } from './test-tokens';
import { checkTicketToken, decodeBase64, looksLikeTicketToken, manifestHash } from './token';

const ticket = {
  id: '0b6f8f5e-2c1a-4d3e-9f10-1234567890ab',
  eventId: '7d2c1b0a-9e8f-4a6b-8c5d-abcdefabcdef',
  tokenVersion: 3,
};
const { privateKey, publicKeyBase64 } = testKeys();
const publicKey = decodeBase64(publicKeyBase64)!;

describe('offline QR check (same format as the API)', () => {
  it('reads a genuine static QR', async () => {
    const result = await checkTicketToken(makeToken(privateKey, ticket), publicKey);
    expect(result).toEqual({
      ok: true,
      claims: { ticketId: ticket.id, eventId: ticket.eventId, tokenVersion: 3, kind: 'static', step: 0 },
    });
  });

  it('accepts a rotating QR within one 30-second step and rejects an older one as expired', async () => {
    const now = Date.parse('2026-12-19T22:00:10Z');
    const fresh = makeToken(privateKey, ticket, { kind: 'rotating', now: now - 30_000 });
    expect((await checkTicketToken(fresh, publicKey, { now })).ok).toBe(true);
    const old = makeToken(privateKey, ticket, { kind: 'rotating', now: now - 95_000 });
    expect(await checkTicketToken(old, publicKey, { now })).toEqual({ ok: false, reason: 'STALE' });
  });

  it('rejects a QR signed with someone else’s key (a forgery)', async () => {
    const forger = testKeys();
    const forged = makeToken(forger.privateKey, ticket);
    expect(await checkTicketToken(forged, publicKey)).toEqual({ ok: false, reason: 'SIGNATURE' });
  });

  it('rejects a genuine QR whose payload was edited (e.g. to another ticket id)', async () => {
    const token = makeToken(privateKey, ticket);
    const [, payload, signature] = token.split('.') as [string, string, string];
    const bytes = Buffer.from(payload, 'base64url');
    bytes[5] = (bytes[5] ?? 0) ^ 0xff;
    const edited = `S1.${bytes.toString('base64url')}.${signature}`;
    expect(await checkTicketToken(edited, publicKey)).toEqual({ ok: false, reason: 'SIGNATURE' });
  });

  it.each([
    '',
    'https://wifi.example/join',
    'S1.',
    'S1.abc',
    'S1.abc.def',
    'S2.AAAA.BBBB',
    `S1.${'A'.repeat(400)}.AAAA`,
    'S1.@@@@.####',
  ])('turns away junk without throwing: %s', async (junk) => {
    expect(await checkTicketToken(junk, publicKey)).toEqual({ ok: false, reason: 'SIGNATURE' });
  });

  it('rejects signed payloads with an unknown format, or a static QR carrying a time step', async () => {
    const future = makeToken(privateKey, ticket, { formatVersion: 2 });
    expect((await checkTicketToken(future, publicKey)).ok).toBe(false);
    const odd = makeToken(privateKey, ticket, { step: 99 });
    expect((await checkTicketToken(odd, publicKey)).ok).toBe(false);
  });

  it('spots the token shape cheaply', () => {
    expect(looksLikeTicketToken(makeToken(privateKey, ticket))).toBe(true);
    expect(looksLikeTicketToken('SNS-ABC123')).toBe(false);
  });
});

describe('manifestHash', () => {
  it('matches the API’s HMAC-SHA256, base64url, 22 characters', async () => {
    const salt = 'q3v9X1-salt_value';
    const hash = await manifestHash(salt, ticket.id);
    expect(hash).toBe(nodeManifestHash(salt, ticket.id));
    expect(hash).toHaveLength(22);
    expect(await manifestHash('another-salt', ticket.id)).not.toBe(hash);
  });
});
