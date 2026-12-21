import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import type { ScanManifest, SyncResult } from '@/types/api';
import {
  batches,
  canAdmitOffline,
  checkOffline,
  describeOffline,
  describeOnline,
  isManifestUsable,
} from './offline';
import { createRepeatFilter } from './qr-reader';
import { createMemoryStore } from './store';
import { syncQueue } from './sync';
import { makeToken, nodeManifestHash, testKeys } from './test-tokens';

const eventId = '7d2c1b0a-9e8f-4a6b-8c5d-abcdefabcdef';
const ada = { id: '0b6f8f5e-2c1a-4d3e-9f10-1234567890ab', eventId, tokenVersion: 1 };
const bola = { id: '1c7f8f5e-2c1a-4d3e-9f10-1234567890ab', eventId, tokenVersion: 2 };
const used = { id: '2d8f8f5e-2c1a-4d3e-9f10-1234567890ab', eventId, tokenVersion: 1 };
const salt = 'fresh-salt-123';
const keys = testKeys();
const now = Date.parse('2026-12-19T22:00:00Z');

function manifest(overrides: Partial<ScanManifest> = {}): ScanManifest {
  return {
    eventId,
    eventTitle: 'SNS 3',
    generatedAt: '2026-12-19T20:00:00Z',
    scanningClosesAt: '2026-12-20T02:00:00Z',
    validUntil: '2026-12-21T02:00:00Z',
    publicKey: keys.publicKeyBase64,
    rotatingStepSeconds: 30,
    salt,
    tiers: ['Regular', 'VIP'],
    tickets: [
      { h: nodeManifestHash(salt, ada.id), v: 1, s: 'V', t: 1, n: 'Ada O.', p: 1 },
      // Bola's ticket was transferred once: version 2.
      { h: nodeManifestHash(salt, bola.id), v: 2, s: 'V', t: 0, n: 'Bola A.' },
      { h: nodeManifestHash(salt, used.id), v: 1, s: 'U', t: 0, n: 'Chi E.' },
    ],
    ...overrides,
  };
}

const stored = (overrides: Partial<ScanManifest> = {}, usedHere: string[] = []) => ({
  ...manifest(overrides),
  usedHere,
});

describe('offline door check', () => {
  it('lets in a genuine ticket on the list, showing the short name and tier', async () => {
    const outcome = await checkOffline(stored(), makeToken(keys.privateKey, ada), now);
    expect(outcome).toMatchObject({ result: 'VALID', holderName: 'Ada O.', tierName: 'VIP', priority: true });
    const display = describeOffline(outcome);
    expect(display).toMatchObject({ tone: 'valid', headline: 'VALID', priority: true, offline: true });
  });

  it('says ALREADY USED for a ticket used before the download, or already let in on this phone', async () => {
    const before = await checkOffline(stored(), makeToken(keys.privateKey, used), now);
    expect(before).toMatchObject({ result: 'ALREADY_USED', byThisPhone: false });
    const here = await checkOffline(
      stored({}, [nodeManifestHash(salt, ada.id)]),
      makeToken(keys.privateKey, ada),
      now,
    );
    expect(here).toMatchObject({ result: 'ALREADY_USED', byThisPhone: true });
    expect(describeOffline(here).tone).toBe('used');
  });

  it('rejects forged, other-party, unknown (refunded) and pre-transfer QR codes', async () => {
    const forger = testKeys();
    const cases: [string, string][] = [
      [makeToken(forger.privateKey, ada), 'SIGNATURE'],
      [
        makeToken(keys.privateKey, { ...ada, eventId: '00000000-0000-4000-8000-000000000000' }),
        'WRONG_EVENT',
      ],
      [makeToken(keys.privateKey, { ...ada, id: '99999999-2c1a-4d3e-9f10-1234567890ab' }), 'NOT_FOUND'],
      // The old QR from before Bola's ticket was transferred.
      [makeToken(keys.privateKey, { ...bola, tokenVersion: 1 }), 'SUPERSEDED'],
      [makeToken(keys.privateKey, ada, { kind: 'rotating', now: now - 5 * 60_000 }), 'STALE'],
    ];
    for (const [token, reason] of cases) {
      const outcome = await checkOffline(stored(), token, now);
      expect(outcome, reason).toEqual({ result: 'INVALID', reason });
      expect(describeOffline(outcome).tone).toBe('invalid');
    }
  });

  it('admits offline only while the door is open, and keeps the list a day longer for syncing', () => {
    expect(canAdmitOffline(manifest(), now)).toBe(true);
    expect(canAdmitOffline(manifest(), Date.parse('2026-12-20T02:00:01Z'))).toBe(false);
    expect(isManifestUsable(manifest(), Date.parse('2026-12-20T02:00:01Z'))).toBe(true);
    expect(isManifestUsable(manifest(), now)).toBe(true);
    expect(isManifestUsable(manifest({ validUntil: '2026-12-19T21:59:59Z' }), now)).toBe(false);
  });
});

describe('what door staff see for online answers', () => {
  const ticket = {
    id: ada.id,
    holderName: 'Ada Okafor',
    tierName: 'VIP',
    code: 'ABCD-EFGH-JK',
    priority: false,
  };
  it('shows who used a ticket, when, and at which door', () => {
    const display = describeOnline({
      result: 'ALREADY_USED',
      ticket,
      checkedInAt: '2026-12-19T22:14:00Z',
      checkedInBy: 'Door 1',
    });
    expect(display).toMatchObject({ tone: 'used', headline: 'ALREADY USED', name: 'Ada Okafor' });
    expect(display.detail).toContain('23:14');
    expect(display.detail).toContain('Door 1');
  });

  it('explains each invalid reason in plain words', () => {
    expect(describeOnline({ result: 'INVALID', reason: 'SUPERSEDED' }).detail).toMatch(/transferred/);
    expect(describeOnline({ result: 'INVALID', reason: 'WRONG_EVENT' }).detail).toMatch(/different/);
    expect(describeOnline({ result: 'VALID', ticket, checkedInAt: '2026-12-19T21:00:00Z' }).tone).toBe(
      'valid',
    );
  });
});

describe('offline queue and sync', () => {
  const scan = (n: number) => ({
    clientScanId: `scan-${String(n).padStart(4, '0')}`,
    token: 'S1.x.y',
    scannedAt: new Date(now + n * 1000).toISOString(),
  });

  function okResult(scans: { clientScanId: string }[], conflictIds: string[] = []): SyncResult {
    return {
      results: scans.map((s) =>
        conflictIds.includes(s.clientScanId)
          ? {
              clientScanId: s.clientScanId,
              conflict: true,
              result: 'ALREADY_USED' as const,
              ticket: {
                id: ada.id,
                holderName: 'Ada Okafor',
                tierName: 'VIP',
                code: 'ABCD-EFGH-JK',
                priority: false,
              },
              checkedInAt: '2026-12-19T21:00:00Z',
              checkedInBy: 'Door 2',
            }
          : {
              clientScanId: s.clientScanId,
              conflict: false,
              result: 'VALID' as const,
              ticket: {
                id: ada.id,
                holderName: 'Ada Okafor',
                tierName: 'VIP',
                code: 'ABCD-EFGH-JK',
                priority: false,
              },
              checkedInAt: '2026-12-19T21:00:00Z',
            },
      ),
      summary: { admitted: 0, alreadyUsed: 0, invalid: 0, conflicts: conflictIds.length },
    };
  }

  it('remembers offline admissions, sends them, empties the queue and reports two-phone conflicts', async () => {
    const store = createMemoryStore();
    await store.saveManifest(manifest());
    await store.recordOfflineAdmission(eventId, 'hash-ada', scan(1));
    await store.recordOfflineAdmission(eventId, 'hash-bola', scan(2));
    expect((await store.getManifest(eventId))?.usedHere).toEqual(['hash-ada', 'hash-bola']);

    const send = vi.fn(async (_event: string, scans: { clientScanId: string }[]) =>
      okResult(scans, ['scan-0002']),
    );
    const report = await syncQueue(store, send);
    expect(send).toHaveBeenCalledWith(eventId, [scan(1), scan(2)]);
    expect(report).toMatchObject({ sent: 2, pending: 0, dropped: 0 });
    expect(report.conflicts).toEqual([{ code: 'ABCD-EFGH-JK', name: 'Ada Okafor' }]);
    expect(await store.queued()).toEqual([]);
  });

  it('keeps scans when there is no signal, and drops them only when the server refuses for good', async () => {
    const store = createMemoryStore();
    await store.recordOfflineAdmission(eventId, 'h', scan(1));
    const offline = await syncQueue(store, async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(offline).toMatchObject({ sent: 0, pending: 1 });
    expect(await store.queued()).toHaveLength(1);

    const closed = await syncQueue(store, async () => {
      throw new ApiError(409, 'SCANNING_CLOSED', 'Scanning has closed');
    });
    expect(closed).toMatchObject({ dropped: 1, pending: 0 });
    expect(await store.queued()).toHaveLength(0);
  });

  it('sends at most 500 scans per request (the API limit)', async () => {
    const store = createMemoryStore();
    for (let i = 0; i < 1203; i += 1) await store.recordOfflineAdmission(eventId, `h${i}`, scan(i));
    const sizes: number[] = [];
    await syncQueue(store, async (_e, scans) => {
      sizes.push(scans.length);
      return okResult(scans);
    });
    expect(sizes).toEqual([500, 500, 203]);
    expect(batches([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });

  it('deletes expired lists and their unsendable scans; a new download starts a clean list', async () => {
    const store = createMemoryStore();
    await store.saveManifest(manifest({ validUntil: '2026-12-19T21:00:00Z' }));
    await store.recordOfflineAdmission(eventId, 'h', scan(1));
    expect(await store.purgeExpired(now)).toEqual({ manifests: 1, scans: 1 });
    expect(await store.getManifest(eventId)).toBeNull();

    const fresh = await store.saveManifest(manifest());
    expect(fresh.usedHere).toEqual([]);
    await store.clear();
    expect(await store.getManifest(eventId)).toBeNull();
  });
});

describe('camera repeat filter', () => {
  it('acts on a QR once while it stays in view, and again after it has been away', () => {
    const allow = createRepeatFilter(4000);
    expect(allow('A', 0)).toBe(true);
    expect(allow('A', 1000)).toBe(false);
    // Still in view every few seconds: never re-acted on.
    expect(allow('A', 4500)).toBe(false);
    expect(allow('A', 8000)).toBe(false);
    // Gone for more than 4 s, then shown again: a deliberate re-scan.
    expect(allow('A', 12_500)).toBe(true);
    expect(allow('B', 12_600)).toBe(true);
  });
});
