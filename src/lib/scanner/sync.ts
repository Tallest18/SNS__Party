/**
 * Sends tickets let in while offline to the API, which applies every rule again and logs each scan.
 * Safe to retry: each scan has a clientScanId, so a scan sent twice is only counted once.
 */
import { ApiError } from '@/lib/api';
import type { OfflineScan, SyncResult } from '@/types/api';
import { batches } from './offline';
import type { ScannerStore } from './store';

export type SendScans = (eventId: string, scans: OfflineScan[]) => Promise<SyncResult>;

export interface SyncReport {
  sent: number;
  /** Let in on this phone AND on another one: two people may have used one ticket. */
  conflicts: { code: string; name: string }[];
  /** Turned down by the server (e.g. refunded while the phone was offline). */
  rejected: number;
  /** Could not be sent and never will be (scanning closed, bad data): dropped from the queue. */
  dropped: number;
  /** Still waiting (no signal, server down): try again later. */
  pending: number;
}

function permanentlyRefused(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 400 || error.code === 'SCANNING_CLOSED');
}

export async function syncQueue(store: ScannerStore, send: SendScans): Promise<SyncReport> {
  const report: SyncReport = { sent: 0, conflicts: [], rejected: 0, dropped: 0, pending: 0 };
  const queued = await store.queued();
  const byEvent = new Map<string, OfflineScan[]>();
  for (const { eventId, ...scan } of queued) {
    byEvent.set(eventId, [...(byEvent.get(eventId) ?? []), scan]);
  }
  for (const [eventId, scans] of byEvent) {
    for (const batch of batches(scans)) {
      const ids = batch.map((scan) => scan.clientScanId);
      try {
        const result = await send(eventId, batch);
        await store.removeQueued(ids);
        report.sent += batch.length;
        for (const row of result.results) {
          if (row.conflict && row.result === 'ALREADY_USED') {
            report.conflicts.push({ code: row.ticket.code, name: row.ticket.holderName });
          }
          if (row.result === 'INVALID') report.rejected += 1;
        }
      } catch (error) {
        if (permanentlyRefused(error)) {
          await store.removeQueued(ids);
          report.dropped += batch.length;
        } else {
          report.pending += batch.length;
        }
      }
    }
  }
  return report;
}
