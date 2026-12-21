/** Admin order helpers (pure, unit-tested). The API enforces every rule; these decide what to show. */
import type { AdminOrderDetail, OrderStatus } from '@/types/api';

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Awaiting payment',
  PAID: 'Paid',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  FLAGGED: 'Flagged',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Partly refunded',
};

export const ORDER_STATUS_TONE: Record<OrderStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'blue'> = {
  PENDING: 'blue',
  PAID: 'success',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
  FLAGGED: 'danger',
  REFUNDED: 'warning',
  PARTIALLY_REFUNDED: 'warning',
};

/** Refunds and overrides need a written reason (the API requires at least 10 characters). */
export const MIN_REASON_LENGTH = 10;

export function canRefund(order: Pick<AdminOrderDetail, 'status'>, permissions: string[]): boolean {
  return order.status === 'PAID' && permissions.includes('orders:refund');
}

export function canResend(order: Pick<AdminOrderDetail, 'status'>, permissions: string[]): boolean {
  return order.status === 'PAID' && permissions.includes('orders:resend');
}

/**
 * Owner-only manual override: for money that reached SNS outside Paystack's normal flow (e.g. a
 * bank transfer), on an order that never got tickets.
 */
export function canOverride(
  order: Pick<AdminOrderDetail, 'status' | 'isComp' | 'tickets' | 'event'>,
  permissions: string[],
  now = new Date(),
): boolean {
  return (
    permissions.includes('payments:override') &&
    !order.isComp &&
    ['PENDING', 'EXPIRED', 'FLAGGED', 'CANCELLED'].includes(order.status) &&
    order.tickets.length === 0 &&
    new Date(order.event.endsAt).getTime() > now.getTime()
  );
}
