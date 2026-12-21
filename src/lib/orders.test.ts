import { describe, expect, it } from 'vitest';
import type { AdminOrderDetail } from '@/types/api';
import { canOverride, canRefund, canResend } from './orders';

const OWNER = ['orders:read', 'orders:refund', 'orders:resend', 'payments:override'];
const ADMIN = ['orders:read', 'orders:refund', 'orders:resend'];
const now = new Date('2027-01-10T12:00:00Z');

const order = (overrides: Partial<AdminOrderDetail> = {}) =>
  ({
    status: 'PAID',
    isComp: false,
    tickets: [],
    event: {
      id: 'e',
      title: 'Party',
      slug: 'p',
      startsAt: '2027-01-19T20:00:00Z',
      endsAt: '2027-01-20T04:00:00Z',
    },
    ...overrides,
  }) as AdminOrderDetail;

describe('admin order actions (what to show; the API enforces the same rules)', () => {
  it('refund and resend only for paid orders, with the permission', () => {
    expect(canRefund(order(), ADMIN)).toBe(true);
    expect(canRefund(order({ status: 'REFUNDED' }), ADMIN)).toBe(false);
    expect(canRefund(order(), ['orders:read'])).toBe(false);
    expect(canResend(order({ status: 'PENDING' }), ADMIN)).toBe(false);
  });

  it('manual override: Owner only, unpaid/flagged orders without tickets, before the party ends', () => {
    expect(canOverride(order({ status: 'FLAGGED' }), OWNER, now)).toBe(true);
    expect(canOverride(order({ status: 'FLAGGED' }), ADMIN, now)).toBe(false);
    expect(canOverride(order({ status: 'PAID' }), OWNER, now)).toBe(false);
    expect(canOverride(order({ status: 'PENDING', isComp: true }), OWNER, now)).toBe(false);
    const withTickets = order({ status: 'FLAGGED', tickets: [{} as AdminOrderDetail['tickets'][0]] });
    expect(canOverride(withTickets, OWNER, now)).toBe(false);
    expect(canOverride(order({ status: 'EXPIRED' }), OWNER, new Date('2027-01-21T00:00:00Z'))).toBe(false);
  });
});
