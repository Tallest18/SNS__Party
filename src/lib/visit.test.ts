import { beforeEach, describe, expect, it } from 'vitest';
import {
  broadcastClickId,
  currentUtm,
  currentVisit,
  isTrackedPath,
  referrerHostOf,
  rememberUtm,
  trackingAllowed,
  withoutClickId,
} from './visit';

const ID = 'AbCdEfGhIjKlMnOpQrStUv';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: () => null,
    length: 0,
  };
}

let storage: Storage;
beforeEach(() => {
  storage = memoryStorage();
});

describe('broadcast links', () => {
  it('reads a well-formed click id only, and takes it out of the address', () => {
    expect(broadcastClickId(`?m=${ID}`)).toBe(ID);
    expect(broadcastClickId('?m=<script>')).toBeNull();
    expect(broadcastClickId('')).toBeNull();
    expect(withoutClickId(`https://sns.ng/e/x?m=${ID}&tier=1#tickets`)).toBe('/e/x?tier=1#tickets');
  });
});

describe('where a sale came from', () => {
  it('remembers the link tags until checkout; tags in the address win', () => {
    expect(currentUtm(storage, '')).toBeUndefined();
    rememberUtm(storage, { source: 'instagram', medium: 'bio' });
    rememberUtm(storage, undefined);
    expect(currentUtm(storage, '?tier=1')).toEqual({ source: 'instagram', medium: 'bio' });
    expect(currentUtm(storage, '?utm_source=whatsapp')).toEqual({ source: 'whatsapp' });
  });

  it('ignores rubbish in storage, and storage that is switched off', () => {
    storage.setItem('sns-utm', '{"source":5,"evil":"x"}');
    expect(currentUtm(storage, '')).toBeUndefined();
    storage.setItem('sns-utm', 'not json');
    expect(currentUtm(storage, '')).toBeUndefined();
    const blocked = {
      ...storage,
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(() => rememberUtm(blocked, { source: 'x' })).not.toThrow();
  });
});

describe('page views for the funnel', () => {
  it('reports public pages only, never one whose address holds a key', () => {
    for (const path of [
      '/',
      '/events',
      '/e/sns-wet-and-wild',
      '/e/sns-wet-and-wild/checkout',
      '/gallery/sns-2-0',
    ]) {
      expect(isTrackedPath(path), path).toBe(true);
    }
    for (const path of [
      '/t/abc123',
      '/feedback/token',
      '/u/token',
      '/account',
      '/admin',
      '/e/x?ref=1',
      '/e/A',
    ]) {
      expect(isTrackedPath(path), path).toBe(false);
    }
  });

  it('respects Do Not Track and Global Privacy Control', () => {
    expect(trackingAllowed({})).toBe(true);
    expect(trackingAllowed({ doNotTrack: '1' })).toBe(false);
    expect(trackingAllowed({ globalPrivacyControl: true })).toBe(false);
  });

  it('keeps only the host of an outside referrer (WhatsApp on Android included)', () => {
    expect(referrerHostOf('android-app://com.whatsapp/', 'sns.ng')).toBe('com.whatsapp');
    expect(referrerHostOf('https://l.instagram.com/?u=https%3A%2F%2Fsns.ng', 'sns.ng')).toBe(
      'l.instagram.com',
    );
    expect(referrerHostOf('https://sns.ng/events', 'sns.ng')).toBeUndefined();
    expect(referrerHostOf('', 'sns.ng')).toBeUndefined();
  });

  it('makes one visit per tab, remembering where the first page came from', () => {
    const first = currentVisit(
      storage,
      'android-app://com.whatsapp/',
      'sns.ng',
      () => 'visit_0123456789abcdef',
    );
    expect(first).toEqual({ id: 'visit_0123456789abcdef', referrerHost: 'com.whatsapp' });
    const later = currentVisit(storage, 'https://sns.ng/', 'sns.ng', () => 'another_0123456789abcd');
    expect(later).toEqual(first);
  });

  it('makes random, URL-safe ids', () => {
    const a = currentVisit(memoryStorage(), '', 'sns.ng');
    const b = currentVisit(memoryStorage(), '', 'sns.ng');
    expect(a?.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a?.id).not.toBe(b?.id);
  });
});
