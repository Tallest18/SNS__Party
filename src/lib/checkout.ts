/**
 * Checkout helpers (pure, unit-tested). Prices are never calculated here: the browser only builds
 * WHAT the buyer wants and shows the API's quote.
 */
import type { CheckoutItem, OrderStatus, PublicTier } from '@/types/api';
import { isBuyable, maxQuantity } from './events';

export type Basket = Record<string, number>;

/** Exactly the wording the API stores with each opt-in (backend checkout.schema.ts CONSENT_WORDING). */
export const CONSENT_TEXT = {
  whatsapp: 'Send me SNS party news and first access on WhatsApp. I can reply STOP at any time.',
  email: 'Send me SNS party news by email. I can unsubscribe at any time.',
};

/** A fresh key per checkout attempt, so a double tap or a retry never creates two orders. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** Only ever send the buyer to Paystack's own checkout page (never a URL from anywhere else). */
export function isPaystackCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'checkout.paystack.com';
  } catch {
    return false;
  }
}

/** The starting basket from `?tier=<id>&qty=<n>` (from the event page), clamped to what's allowed. */
export function initialBasket(tiers: PublicTier[], tierId: string | null, qty: string | null): Basket {
  const basket: Basket = {};
  const tier = tiers.find((t) => t.id === tierId && isBuyable(t));
  if (tier) {
    const wanted = Number.parseInt(qty ?? '', 10);
    basket[tier.id] = clampQuantity(tier, Number.isFinite(wanted) ? wanted : tier.minPerOrder);
  }
  return basket;
}

export function clampQuantity(
  tier: Pick<PublicTier, 'minPerOrder' | 'maxPerOrder' | 'remaining'>,
  qty: number,
) {
  if (qty <= 0) return 0;
  return Math.min(Math.max(qty, tier.minPerOrder), maxQuantity(tier));
}

export function basketItems(basket: Basket): { tierId: string; quantity: number }[] {
  return Object.entries(basket)
    .filter(([, quantity]) => quantity > 0)
    .map(([tierId, quantity]) => ({ tierId, quantity }));
}

// ── Members (loyalty) ──

/** Ticket types this member can already buy replace the "not on sale yet" ones in the list. */
export function withEarlyTiers(tiers: PublicTier[], early: PublicTier[]): PublicTier[] {
  return tiers.map((tier) => early.find((t) => t.id === tier.id) ?? tier);
}

// ── Access codes (private tiers) ──

/** Private tiers an access code opened (api.checkout.unlock), with the code that opened them. */
export interface UnlockedTiers {
  code: string;
  tiers: PublicTier[];
}

/** Public tiers first, then private ones not already listed. */
export function mergeTiers(publicTiers: PublicTier[], unlocked: UnlockedTiers[]): PublicTier[] {
  const seen = new Set(publicTiers.map((t) => t.id));
  const extra: PublicTier[] = [];
  for (const group of unlocked) {
    for (const tier of group.tiers) {
      if (!seen.has(tier.id)) {
        seen.add(tier.id);
        extra.push(tier);
      }
    }
  }
  return [...publicTiers, ...extra];
}

/** Adds an unlocked tier's access code to its basket line (the API re-checks the code). */
export function withUnlockCodes(
  items: { tierId: string; quantity: number }[],
  unlocked: UnlockedTiers[],
): CheckoutItem[] {
  return items.map((item) => {
    const code = unlocked.find((group) => group.tiers.some((t) => t.id === item.tierId))?.code;
    return code ? { ...item, unlockCode: code } : item;
  });
}

/** Adds (or replaces) the tiers a code opened; a code that's entered again replaces its group. */
export function addUnlocked(current: UnlockedTiers[], next: UnlockedTiers): UnlockedTiers[] {
  return [...current.filter((group) => group.code !== next.code), next];
}

/** Tickets the basket will issue (tables count every seat). */
export function ticketCount(basket: Basket, tiers: Pick<PublicTier, 'id' | 'seatsPerUnit'>[]): number {
  return basketItems(basket).reduce((sum, { tierId, quantity }) => {
    const seats = tiers.find((t) => t.id === tierId)?.seatsPerUnit ?? 1;
    return sum + quantity * Math.max(1, seats);
  }, 0);
}

/** Friends who can get their own ticket on WhatsApp (the buyer keeps the first one). */
export function guestSlots(tickets: number): number {
  return Math.max(0, Math.min(tickets - 1, 49));
}

/** UTM tags from the share link (WhatsApp status, Instagram bio…), for the host's sales report. */
export function readUtm(
  params: URLSearchParams,
): { source?: string; medium?: string; campaign?: string } | undefined {
  const pick = (key: string) => params.get(key)?.trim().slice(0, 80) || undefined;
  const utm = { source: pick('utm_source'), medium: pick('utm_medium'), campaign: pick('utm_campaign') };
  const entries = Object.entries(utm).filter(([, v]) => v !== undefined);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

// ── After Paystack ──

const ORDER_KEY_PREFIX = 'sns-order-key:';

/**
 * The order's access key lets THIS browser show the tickets on the return page. It's kept in
 * sessionStorage (this tab only, gone when it closes), never in the URL Paystack sees.
 */
export function rememberOrderKey(storage: Storage, reference: string, key: string): void {
  try {
    storage.setItem(ORDER_KEY_PREFIX + reference, key);
  } catch {
    // Private mode / storage full: the tickets still arrive on WhatsApp.
  }
}

export function recallOrderKey(storage: Storage, reference: string): string | undefined {
  try {
    return storage.getItem(ORDER_KEY_PREFIX + reference) ?? undefined;
  } catch {
    return undefined;
  }
}

export const ORDER_REFERENCE_PATTERN = /^SNS-[A-Z0-9]{16}$/;

/** Poll quickly at first (webhooks usually land in seconds), then back off; stop after ~3 minutes. */
export function pollDelayMs(attempt: number): number | null {
  if (attempt < 15) return 2_000;
  if (attempt < 39) return 5_000;
  return null;
}

export interface StatusCopy {
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  body: string;
}

export function orderStatusCopy(status: OrderStatus): StatusCopy {
  switch (status) {
    case 'PENDING':
      return {
        tone: 'info',
        title: 'Confirming your payment…',
        body: 'This usually takes a few seconds. Keep this page open; your tickets will also arrive on WhatsApp.',
      };
    case 'PAID':
      return {
        tone: 'success',
        title: "You're in! 🎉",
        body: 'Your tickets are below and on their way to WhatsApp. Each guest gets their own QR.',
      };
    case 'FLAGGED':
      return {
        tone: 'warning',
        title: "We're checking your payment",
        body: "Something about this payment needs a quick look from the SNS team. Don't pay again: we'll message you on WhatsApp.",
      };
    case 'EXPIRED':
    case 'CANCELLED':
      return {
        tone: 'danger',
        title: 'Payment not completed',
        body: 'Your tickets were not reserved. If money left your account, message us on WhatsApp with your order reference.',
      };
    case 'REFUNDED':
    case 'PARTIALLY_REFUNDED':
      return { tone: 'info', title: 'This order was refunded', body: 'Its tickets no longer work.' };
  }
}
