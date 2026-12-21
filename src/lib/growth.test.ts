import { describe, expect, it } from 'vitest';
import {
  canDeletePromo,
  commissionInputValue,
  commissionText,
  promoDiscountText,
  promoUsageText,
  waitlistNotifyWaitMinutes,
} from './growth';

describe('promo code display', () => {
  it('describes the discount', () => {
    expect(promoDiscountText({ discountType: 'PERCENT', percentOff: 20, amountOffKobo: null })).toBe(
      '20% off',
    );
    expect(promoDiscountText({ discountType: 'FIXED', percentOff: null, amountOffKobo: 500_000 })).toMatch(
      /₦5,000 off/,
    );
  });

  it('describes usage limits', () => {
    expect(promoUsageText({ usedCount: 3, maxUses: 50, maxUsesPerBuyer: 1 })).toBe(
      '3 of 50 used · 1 per buyer',
    );
    expect(promoUsageText({ usedCount: 0, maxUses: null, maxUsesPerBuyer: null })).toBe(
      '0 used · no limit per buyer',
    );
  });

  it('only offers delete for codes nobody has used', () => {
    const stats = { paidOrders: 0, revenueKobo: 0, discountKobo: 0 };
    expect(canDeletePromo({ usedCount: 0, stats })).toBe(true);
    expect(canDeletePromo({ usedCount: 1, stats })).toBe(false);
    expect(canDeletePromo({ usedCount: 0, stats: { ...stats, paidOrders: 1 } })).toBe(false);
  });
});

describe('promoter commission', () => {
  it('shows basis points as a percentage', () => {
    expect(commissionText(500)).toBe('5%');
    expect(commissionText(750)).toBe('7.5%');
    expect(commissionText(null)).toBe('No commission');
    expect(commissionText(0)).toBe('No commission');
    expect(commissionInputValue(750)).toBe('7.5');
    expect(commissionInputValue(null)).toBe('');
  });
});

describe('waitlist messages', () => {
  it('waits 10 minutes between messages, like the API', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    expect(waitlistNotifyWaitMinutes(null, now)).toBe(0);
    expect(waitlistNotifyWaitMinutes('2026-12-09T11:55:30Z', now)).toBe(6);
    expect(waitlistNotifyWaitMinutes('2026-12-09T11:50:00Z', now)).toBe(0);
  });
});
