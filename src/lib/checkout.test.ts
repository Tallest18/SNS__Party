import { describe, expect, it } from 'vitest';
import type { PublicTier } from '@/types/api';
import {
  addUnlocked,
  basketItems,
  clampQuantity,
  guestSlots,
  initialBasket,
  isPaystackCheckoutUrl,
  mergeTiers,
  newIdempotencyKey,
  orderStatusCopy,
  pollDelayMs,
  readUtm,
  recallOrderKey,
  rememberOrderKey,
  ticketCount,
  withEarlyTiers,
  withUnlockCodes,
} from './checkout';

const tier = (overrides: Partial<PublicTier> = {}): PublicTier => ({
  id: 't-girls',
  name: 'Girls',
  description: null,
  type: 'REGULAR',
  priceKobo: 500_000,
  seatsPerUnit: 1,
  bundle: null,
  minPerOrder: 1,
  maxPerOrder: 10,
  salesStartAt: null,
  salesEndAt: null,
  state: 'ON_SALE',
  lowStock: false,
  earlyAccess: null,
  ...overrides,
});

describe('checkout helpers', () => {
  it('only redirects to Paystack’s own https checkout page', () => {
    expect(isPaystackCheckoutUrl('https://checkout.paystack.com/abc123')).toBe(true);
    expect(isPaystackCheckoutUrl('http://checkout.paystack.com/abc')).toBe(false);
    expect(isPaystackCheckoutUrl('https://checkout.paystack.com.evil.example/abc')).toBe(false);
    expect(isPaystackCheckoutUrl('https://evil.example/?checkout.paystack.com')).toBe(false);
    expect(isPaystackCheckoutUrl('javascript:alert(1)')).toBe(false);
    expect(isPaystackCheckoutUrl('not a url')).toBe(false);
  });

  it('makes idempotency keys the API accepts, different every time', () => {
    const a = newIdempotencyKey();
    expect(a).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(newIdempotencyKey()).not.toBe(a);
  });

  it('builds the starting basket from the event page link, within the limits', () => {
    const tiers = [tier(), tier({ id: 't-vip', state: 'SOLD_OUT' }), tier({ id: 't-low', remaining: 3 })];
    expect(initialBasket(tiers, 't-girls', '2')).toEqual({ 't-girls': 2 });
    expect(initialBasket(tiers, 't-girls', '99')).toEqual({ 't-girls': 10 });
    expect(initialBasket(tiers, 't-low', '5')).toEqual({ 't-low': 3 });
    expect(initialBasket(tiers, 't-girls', 'abc')).toEqual({ 't-girls': 1 });
    expect(initialBasket(tiers, 't-vip', '1')).toEqual({}); // sold out
    expect(initialBasket(tiers, 'unknown', '1')).toEqual({});
    expect(clampQuantity(tier({ minPerOrder: 2 }), 1)).toBe(2);
    expect(clampQuantity(tier(), 0)).toBe(0);
  });

  it('opens ticket types early for members, in their usual place', () => {
    const later = tier({ id: 't-vip', state: 'NOT_STARTED' });
    const early = tier({ id: 't-vip', state: 'ON_SALE' });
    expect(withEarlyTiers([later, tier()], [early])).toEqual([early, tier()]);
    expect(withEarlyTiers([later], [])).toEqual([later]);
  });

  it('counts tickets (tables count each seat) and guest slots', () => {
    const tiers = [tier(), tier({ id: 't-table', seatsPerUnit: 6 })];
    const basket = { 't-girls': 2, 't-table': 1, 't-zero': 0 };
    expect(basketItems(basket)).toEqual([
      { tierId: 't-girls', quantity: 2 },
      { tierId: 't-table', quantity: 1 },
    ]);
    expect(ticketCount(basket, tiers)).toBe(8);
    expect(guestSlots(8)).toBe(7);
    expect(guestSlots(1)).toBe(0);
    expect(guestSlots(0)).toBe(0);
    expect(guestSlots(200)).toBe(49);
  });

  it('reads UTM tags from share links', () => {
    expect(readUtm(new URLSearchParams('utm_source=whatsapp&utm_medium=status'))).toEqual({
      source: 'whatsapp',
      medium: 'status',
    });
    expect(readUtm(new URLSearchParams('ref=x'))).toBeUndefined();
  });

  it('keeps the order access key in session storage only, per order', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as unknown as Storage;
    rememberOrderKey(storage, 'SNS-AAAAAAAAAAAAAAAA', 'k'.repeat(24));
    expect(recallOrderKey(storage, 'SNS-AAAAAAAAAAAAAAAA')).toBe('k'.repeat(24));
    expect(recallOrderKey(storage, 'SNS-BBBBBBBBBBBBBBBB')).toBeUndefined();
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    } as unknown as Storage;
    expect(() => rememberOrderKey(broken, 'SNS-A', 'k')).not.toThrow();
    expect(recallOrderKey(broken, 'SNS-A')).toBeUndefined();
  });

  it('polls fast, then slower, then stops', () => {
    expect(pollDelayMs(0)).toBe(2_000);
    expect(pollDelayMs(20)).toBe(5_000);
    expect(pollDelayMs(39)).toBeNull();
  });

  it('tells a buyer with a flagged payment not to pay again', () => {
    expect(orderStatusCopy('FLAGGED').body).toContain("Don't pay again");
    expect(orderStatusCopy('PAID').tone).toBe('success');
    expect(orderStatusCopy('EXPIRED').tone).toBe('danger');
  });
});

describe('access codes (private tiers)', () => {
  const vip = tier({ id: 't-vip', name: 'Guest list VIP' });
  const table = tier({ id: 't-table', name: 'Partner table' });

  it('lists unlocked tiers after the public ones, once each', () => {
    const publicTiers = [tier()];
    const merged = mergeTiers(publicTiers, [
      { code: 'SUGAR25', tiers: [vip] },
      { code: 'PARTNER9', tiers: [vip, table] },
    ]);
    expect(merged.map((t) => t.id)).toEqual(['t-girls', 't-vip', 't-table']);
  });

  it('sends the code with the lines it unlocked (the API checks it again)', () => {
    const unlocked = [{ code: 'SUGAR25', tiers: [vip] }];
    expect(
      withUnlockCodes(
        [
          { tierId: 't-girls', quantity: 2 },
          { tierId: 't-vip', quantity: 1 },
        ],
        unlocked,
      ),
    ).toEqual([
      { tierId: 't-girls', quantity: 2 },
      { tierId: 't-vip', quantity: 1, unlockCode: 'SUGAR25' },
    ]);
  });

  it('replaces a code entered twice instead of listing it twice', () => {
    const first = addUnlocked([], { code: 'SUGAR25', tiers: [vip] });
    const again = addUnlocked(first, { code: 'SUGAR25', tiers: [vip, table] });
    expect(again).toEqual([{ code: 'SUGAR25', tiers: [vip, table] }]);
  });
});
