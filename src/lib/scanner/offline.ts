/**
 * What the phone decides on its own when there is no signal, and how every answer (online or
 * offline) is shown at the door.
 *
 * Offline rules, in order (the server applies the same ones again when the phone syncs):
 *   1. our signature (and not an expired rotating QR)       → else INVALID
 *   2. for THIS party                                        → else INVALID (wrong party)
 *   3. on the downloaded list (matched by HMAC of the id)    → else INVALID (not found / refunded)
 *   4. same token version as the list                        → else INVALID (old QR after a transfer)
 *   5. not already used (per the list, or by this phone)     → else ALREADY USED
 *   6. VALID: remember it on this phone and queue it for sync
 */
import { formatLagosTime } from '@/lib/utils';
import type { ScanInvalidReason, ScanManifest, ScanOutcome } from '@/types/api';
import { checkTicketToken, decodeBase64, manifestHash } from './token';

export type OfflineOutcome =
  | { result: 'VALID'; hash: string; holderName: string; tierName: string; priority: boolean }
  | { result: 'ALREADY_USED'; hash: string; holderName: string; tierName: string; byThisPhone: boolean }
  | { result: 'INVALID'; reason: ScanInvalidReason };

/** A manifest as kept on the phone. */
export interface StoredManifest extends ScanManifest {
  /** Hashes of tickets this phone let in while offline (survives a reload). */
  usedHere: string[];
}

/** Keep the list (and sync its scans) until `validUntil`. */
export function isManifestUsable(manifest: Pick<ScanManifest, 'validUntil'>, now = Date.now()): boolean {
  return Date.parse(manifest.validUntil) > now;
}

/** Let people in offline only while the door is open (same window as the API). */
export function canAdmitOffline(manifest: Pick<ScanManifest, 'scanningClosesAt'>, now = Date.now()): boolean {
  return Date.parse(manifest.scanningClosesAt) > now;
}

export async function checkOffline(
  manifest: StoredManifest,
  token: string,
  now = Date.now(),
): Promise<OfflineOutcome> {
  const publicKey = decodeBase64(manifest.publicKey);
  if (!publicKey) return { result: 'INVALID', reason: 'SIGNATURE' };
  const check = await checkTicketToken(token, publicKey, { now, stepSeconds: manifest.rotatingStepSeconds });
  if (!check.ok) return { result: 'INVALID', reason: check.reason };
  const { claims } = check;
  if (claims.eventId !== manifest.eventId) return { result: 'INVALID', reason: 'WRONG_EVENT' };
  const hash = await manifestHash(manifest.salt, claims.ticketId);
  const entry = manifest.tickets.find((t) => t.h === hash);
  // Refunded / cancelled tickets are not on the list at all.
  if (!entry) return { result: 'INVALID', reason: 'NOT_FOUND' };
  if (entry.v !== claims.tokenVersion) return { result: 'INVALID', reason: 'SUPERSEDED' };
  const who = { hash, holderName: entry.n, tierName: manifest.tiers[entry.t] ?? 'Ticket' };
  const byThisPhone = manifest.usedHere.includes(hash);
  if (entry.s === 'U' || byThisPhone) return { result: 'ALREADY_USED', ...who, byThisPhone };
  return { result: 'VALID', ...who, priority: entry.p === 1 };
}

// ── What staff see ──

export type ScanTone = 'valid' | 'used' | 'invalid';

export interface ScanDisplay {
  tone: ScanTone;
  headline: string;
  name?: string;
  tier?: string;
  code?: string;
  /** Their loyalty tier includes the priority line. */
  priority?: boolean;
  detail: string;
  offline: boolean;
}

export const INVALID_REASON_TEXT: Record<ScanInvalidReason, string> = {
  SIGNATURE: 'Not an SNS ticket. The QR is fake or damaged.',
  STALE: 'This QR has expired. Ask them to reopen My tickets for a fresh one.',
  WRONG_EVENT: 'This ticket is for a different SNS party.',
  NOT_FOUND: 'No such ticket for this party (or it was refunded).',
  SUPERSEDED: 'Old QR: this ticket was transferred to someone else. Ask for the new QR.',
  VOID: 'This ticket was refunded or cancelled.',
};

export function describeOnline(outcome: ScanOutcome): ScanDisplay {
  if (outcome.result === 'VALID') {
    return {
      tone: 'valid',
      headline: 'VALID',
      name: outcome.ticket.holderName,
      tier: outcome.ticket.tierName,
      code: outcome.ticket.code,
      priority: outcome.ticket.priority,
      detail: `Let in at ${formatLagosTime(outcome.checkedInAt)}`,
      offline: false,
    };
  }
  if (outcome.result === 'ALREADY_USED') {
    return {
      tone: 'used',
      headline: 'ALREADY USED',
      name: outcome.ticket.holderName,
      tier: outcome.ticket.tierName,
      code: outcome.ticket.code,
      detail: `Used at ${formatLagosTime(outcome.checkedInAt)} by ${outcome.checkedInBy}. Do not let in again.`,
      offline: false,
    };
  }
  return {
    tone: 'invalid',
    headline: 'INVALID',
    detail: INVALID_REASON_TEXT[outcome.reason],
    offline: false,
  };
}

export function describeOffline(outcome: OfflineOutcome): ScanDisplay {
  if (outcome.result === 'VALID') {
    return {
      tone: 'valid',
      headline: 'VALID',
      name: outcome.holderName,
      tier: outcome.tierName,
      priority: outcome.priority,
      detail: 'Checked offline. It will sync when the phone is back online.',
      offline: true,
    };
  }
  if (outcome.result === 'ALREADY_USED') {
    return {
      tone: 'used',
      headline: 'ALREADY USED',
      name: outcome.holderName,
      tier: outcome.tierName,
      detail: outcome.byThisPhone
        ? 'Already let in on this phone. Do not let in again.'
        : 'Already let in before the offline list was downloaded. Do not let in again.',
      offline: true,
    };
  }
  return { tone: 'invalid', headline: 'INVALID', detail: INVALID_REASON_TEXT[outcome.reason], offline: true };
}

/** A not-an-SNS-QR answer that needs no network. */
export function notATicket(): ScanDisplay {
  return { tone: 'invalid', headline: 'INVALID', detail: INVALID_REASON_TEXT.SIGNATURE, offline: false };
}

/** Offline scans waiting to be sent: the server's sync limit is 500 per request. */
export function batches<T>(items: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
