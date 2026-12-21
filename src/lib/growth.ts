/**
 * Display helpers for the growth screens (promo codes, referrals, waitlist). Pure and unit-tested
 * in growth.test.ts. The API enforces every rule; these only decide what to show.
 */
import type { AdminPromoCode, PromoState, RewardStatus, WaitlistStatus } from '@/types/api';
import { formatNaira } from './utils';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'blue' | 'pink';

export const PROMO_STATE_LABEL: Record<PromoState, string> = {
  LIVE: 'Live',
  SCHEDULED: 'Starts later',
  EXPIRED: 'Expired',
  USED_UP: 'Used up',
  OFF: 'Switched off',
};

export const PROMO_STATE_TONE: Record<PromoState, Tone> = {
  LIVE: 'success',
  SCHEDULED: 'blue',
  EXPIRED: 'neutral',
  USED_UP: 'warning',
  OFF: 'neutral',
};

export function promoDiscountText(
  promo: Pick<AdminPromoCode, 'discountType' | 'percentOff' | 'amountOffKobo'>,
): string {
  if (promo.discountType === 'PERCENT') return `${promo.percentOff ?? 0}% off`;
  return `${formatNaira(promo.amountOffKobo ?? 0)} off`;
}

export function promoUsageText(
  promo: Pick<AdminPromoCode, 'usedCount' | 'maxUses' | 'maxUsesPerBuyer'>,
): string {
  const total =
    promo.maxUses === null ? `${promo.usedCount} used` : `${promo.usedCount} of ${promo.maxUses} used`;
  const perBuyer =
    promo.maxUsesPerBuyer === null ? 'no limit per buyer' : `${promo.maxUsesPerBuyer} per buyer`;
  return `${total} · ${perBuyer}`;
}

/** A code that has been used is kept for the records (orders point at it): switch it off instead. */
export function canDeletePromo(promo: Pick<AdminPromoCode, 'usedCount' | 'stats'>): boolean {
  return promo.usedCount === 0 && promo.stats.paidOrders === 0;
}

export const REWARD_STATUS_LABEL: Record<RewardStatus, string> = {
  PENDING_REVIEW: 'To review',
  APPROVED: 'Approved',
  PAID: 'Given',
  REJECTED: 'Rejected',
};

export const REWARD_STATUS_TONE: Record<RewardStatus, Tone> = {
  PENDING_REVIEW: 'warning',
  APPROVED: 'blue',
  PAID: 'success',
  REJECTED: 'neutral',
};

/** 500 → "5%", 750 → "7.5%", null → "No commission". */
export function commissionText(bps: number | null): string {
  if (bps === null || bps === 0) return 'No commission';
  return `${(bps / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}%`;
}

/** For the commission input: 750 → "7.5", null → "". */
export function commissionInputValue(bps: number | null): string {
  return bps === null ? '' : String(bps / 100);
}

export const WAITLIST_STATUS_LABEL: Record<WaitlistStatus, string> = {
  WAITING: 'Waiting',
  NOTIFIED: 'Messaged',
  CONVERTED: 'Bought a ticket',
  REMOVED: 'Removed',
};

export const WAITLIST_NOTIFY_EVERY_MINUTES = 10;

/** Minutes until the waitlist can be messaged again (0 = now). Mirrors the API's 10-minute rule. */
export function waitlistNotifyWaitMinutes(lastNotifiedAt: string | null, now: Date = new Date()): number {
  if (!lastNotifiedAt) return 0;
  const next = new Date(lastNotifiedAt).getTime() + WAITLIST_NOTIFY_EVERY_MINUTES * 60_000;
  return Math.max(0, Math.ceil((next - now.getTime()) / 60_000));
}
