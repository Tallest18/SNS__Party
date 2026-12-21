/**
 * What the scanner keeps on the phone (IndexedDB), so it keeps working with no signal:
 *   - manifests: the offline ticket list per party (hashed ids, "Ada O." names), deleted after
 *     `validUntil` or when staff sign out;
 *   - queue: tickets let in while offline, waiting to be sent to the API.
 *
 * Tests (and browsers without IndexedDB) use the in-memory version with the same interface.
 */
import type { OfflineScan, ScanManifest } from '@/types/api';
import { isManifestUsable, type StoredManifest } from './offline';

export interface QueuedScan extends OfflineScan {
  eventId: string;
}

export interface ScannerStore {
  getManifest(eventId: string): Promise<StoredManifest | null>;
  /** Replaces the list for that party (the caller syncs the queue first: the salt changes). */
  saveManifest(manifest: ScanManifest): Promise<StoredManifest>;
  /** Remembers an offline admission and queues it, in one step. */
  recordOfflineAdmission(eventId: string, hash: string, scan: OfflineScan): Promise<void>;
  queued(eventId?: string): Promise<QueuedScan[]>;
  removeQueued(clientScanIds: string[]): Promise<void>;
  /** Deletes lists past their `validUntil`, with any scans that can no longer be synced. */
  purgeExpired(now?: number): Promise<{ manifests: number; scans: number }>;
  clear(): Promise<void>;
}

export function createMemoryStore(): ScannerStore {
  const manifests = new Map<string, StoredManifest>();
  const queue = new Map<string, QueuedScan>();
  return {
    async getManifest(eventId) {
      const found = manifests.get(eventId);
      return found ? structuredClone(found) : null;
    },
    async saveManifest(manifest) {
      const stored: StoredManifest = { ...structuredClone(manifest), usedHere: [] };
      manifests.set(manifest.eventId, stored);
      return structuredClone(stored);
    },
    async recordOfflineAdmission(eventId, hash, scan) {
      const manifest = manifests.get(eventId);
      if (manifest && !manifest.usedHere.includes(hash)) manifest.usedHere.push(hash);
      queue.set(scan.clientScanId, { ...scan, eventId });
    },
    async queued(eventId) {
      return [...queue.values()]
        .filter((scan) => !eventId || scan.eventId === eventId)
        .sort((a, b) => a.scannedAt.localeCompare(b.scannedAt));
    },
    async removeQueued(ids) {
      for (const id of ids) queue.delete(id);
    },
    async purgeExpired(now = Date.now()) {
      let removedManifests = 0;
      let removedScans = 0;
      for (const [eventId, manifest] of manifests) {
        if (isManifestUsable(manifest, now)) continue;
        manifests.delete(eventId);
        removedManifests += 1;
        for (const [id, scan] of queue) {
          if (scan.eventId === eventId) {
            queue.delete(id);
            removedScans += 1;
          }
        }
      }
      return { manifests: removedManifests, scans: removedScans };
    },
    async clear() {
      manifests.clear();
      queue.clear();
    },
  };
}

// ── IndexedDB ──

const DB_NAME = 'sns-scanner';
const DB_VERSION = 1;
const MANIFESTS = 'manifests';
const QUEUE = 'queue';

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MANIFESTS)) db.createObjectStore(MANIFESTS, { keyPath: 'eventId' });
      if (!db.objectStoreNames.contains(QUEUE)) {
        db.createObjectStore(QUEUE, { keyPath: 'clientScanId' }).createIndex('eventId', 'eventId');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function createIndexedDbStore(): ScannerStore {
  let opened: Promise<IDBDatabase> | null = null;
  const db = () => (opened ??= openDatabase());

  return {
    async getManifest(eventId) {
      const tx = (await db()).transaction(MANIFESTS, 'readonly');
      return (
        ((await promisify(tx.objectStore(MANIFESTS).get(eventId))) as StoredManifest | undefined) ?? null
      );
    },
    async saveManifest(manifest) {
      const stored: StoredManifest = { ...manifest, usedHere: [] };
      const tx = (await db()).transaction(MANIFESTS, 'readwrite');
      tx.objectStore(MANIFESTS).put(stored);
      await done(tx);
      return stored;
    },
    async recordOfflineAdmission(eventId, hash, scan) {
      const tx = (await db()).transaction([MANIFESTS, QUEUE], 'readwrite');
      const manifests = tx.objectStore(MANIFESTS);
      const manifest = (await promisify(manifests.get(eventId))) as StoredManifest | undefined;
      if (manifest && !manifest.usedHere.includes(hash)) {
        manifest.usedHere.push(hash);
        manifests.put(manifest);
      }
      tx.objectStore(QUEUE).put({ ...scan, eventId } satisfies QueuedScan);
      await done(tx);
    },
    async queued(eventId) {
      const tx = (await db()).transaction(QUEUE, 'readonly');
      const store = tx.objectStore(QUEUE);
      const rows = (await promisify(
        eventId ? store.index('eventId').getAll(eventId) : store.getAll(),
      )) as QueuedScan[];
      return rows.sort((a, b) => a.scannedAt.localeCompare(b.scannedAt));
    },
    async removeQueued(ids) {
      if (ids.length === 0) return;
      const tx = (await db()).transaction(QUEUE, 'readwrite');
      for (const id of ids) tx.objectStore(QUEUE).delete(id);
      await done(tx);
    },
    async purgeExpired(now = Date.now()) {
      const tx = (await db()).transaction([MANIFESTS, QUEUE], 'readwrite');
      const manifests = (await promisify(tx.objectStore(MANIFESTS).getAll())) as StoredManifest[];
      let removedManifests = 0;
      let removedScans = 0;
      for (const manifest of manifests) {
        if (isManifestUsable(manifest, now)) continue;
        tx.objectStore(MANIFESTS).delete(manifest.eventId);
        removedManifests += 1;
        const keys = await promisify(tx.objectStore(QUEUE).index('eventId').getAllKeys(manifest.eventId));
        for (const key of keys) tx.objectStore(QUEUE).delete(key);
        removedScans += keys.length;
      }
      await done(tx);
      return { manifests: removedManifests, scans: removedScans };
    },
    async clear() {
      const tx = (await db()).transaction([MANIFESTS, QUEUE], 'readwrite');
      tx.objectStore(MANIFESTS).clear();
      tx.objectStore(QUEUE).clear();
      await done(tx);
    },
  };
}

let shared: ScannerStore | null = null;

/** One store per tab: IndexedDB when the browser has it, memory otherwise. */
export function scannerStore(): ScannerStore {
  shared ??= typeof indexedDB === 'undefined' ? createMemoryStore() : createIndexedDbStore();
  return shared;
}
