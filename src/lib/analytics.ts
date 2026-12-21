/**
 * Helpers for the admin dashboard (Section 4.9): number formats, chart scales, plain-English
 * labels for the activity log, and the editions comparison. Pure functions, tested in analytics.test.ts.
 */
import type { AnalyticsOverview, EditionRow, Role } from '@/types/api';
import { formatNaira } from './utils';

/** A clean top for an axis: 1, 2, 2.5 or 5 × a power of ten, at or above `value`. */
export function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}

/** "42%" ("–" when there is nothing to divide by). */
export function percent(part: number, whole: number): string {
  if (whole <= 0) return '–';
  const value = (part / whole) * 100;
  return `${value > 0 && value < 1 ? '<1' : Math.round(value)}%`;
}

/** "1,284" under 10,000, then "12.9k", "1.2m". */
export function formatCount(n: number): string {
  if (Math.abs(n) < 10_000) return n.toLocaleString('en-NG');
  if (Math.abs(n) < 1_000_000) return `${(n / 1_000).toFixed(n < 100_000 ? 1 : 0).replace(/\.0$/, '')}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
}

/** Short naira for axes and tight spaces: "₦950", "₦45k", "₦1.2m". Full amounts stay in tables. */
export function formatNairaCompact(kobo: number): string {
  const naira = kobo / 100;
  if (Math.abs(naira) < 1_000) return formatNaira(kobo);
  if (Math.abs(naira) < 1_000_000)
    return `₦${(naira / 1_000).toFixed(naira < 10_000 ? 1 : 0).replace(/\.0$/, '')}k`;
  return `₦${(naira / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
}

/** "19 Dec" from "2026-12-19" (a Lagos calendar day from the API). */
export function shortDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** What's waiting for the host, with where to deal with it. */
export const ATTENTION: {
  key: keyof AnalyticsOverview['attention'];
  label: (n: number) => string;
  href: string;
}[] = [
  {
    key: 'flaggedOrders',
    label: (n) => `${n} flagged order${n === 1 ? '' : 's'} to check`,
    href: '/admin/orders',
  },
  {
    key: 'deletionRequests',
    label: (n) => `${n} data deletion request${n === 1 ? '' : 's'} (answer within 30 days)`,
    href: '/admin/audience',
  },
  { key: 'enquiries', label: (n) => `${n} new enquir${n === 1 ? 'y' : 'ies'}`, href: '/admin/enquiries' },
  {
    key: 'photoRemovals',
    label: (n) => `${n} photo removal request${n === 1 ? '' : 's'}`,
    href: '/admin/gallery',
  },
  {
    key: 'rewards',
    label: (n) => `${n} referral reward${n === 1 ? '' : 's'} to review`,
    href: '/admin/referrals',
  },
  {
    key: 'flaggedReferrals',
    label: (n) => `${n} flagged referral${n === 1 ? '' : 's'}`,
    href: '/admin/referrals',
  },
  {
    key: 'testimonials',
    label: (n) => `${n} comment${n === 1 ? '' : 's'} to approve`,
    href: '/admin/feedback',
  },
];

// ── Activity log ──

const ACTIONS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.otp_login': 'Guest signed in with a code',
  'auth.logout_all': 'Signed out everywhere',
  'auth.password_changed': 'Changed their password',
  'auth.step_up': 'Confirmed a 2FA code',
  'staff.create': 'Invited a staff member',
  'staff.update': 'Changed a staff account',
  'staff.invite_accepted': 'Accepted a staff invite',
  'staff.sessions_revoked': 'Signed a staff member out everywhere',
  'event.create': 'Created a party',
  'event.update': 'Edited a party',
  'event.delete': 'Deleted a draft party',
  'event.status': 'Changed a party’s status',
  'event.sales_paused': 'Paused ticket sales',
  'event.sales_resumed': 'Resumed ticket sales',
  'event.staff.assign': 'Added someone to a door team',
  'event.staff.unassign': 'Removed someone from a door team',
  'event.guest_list': 'Downloaded a guest list',
  'event.referral-rule': 'Changed a party’s referral reward',
  'tier.create': 'Added a ticket type',
  'tier.update': 'Edited a ticket type',
  'tier.delete': 'Removed a ticket type',
  'order.paid': 'Order paid',
  'order.flagged': 'Order flagged (payment did not match)',
  'order.refund': 'Refunded an order',
  'order.refunded': 'Order refunded in Paystack',
  'order.comp': 'Gave free tickets',
  'order.comp_cancel': 'Cancelled free tickets',
  'order.resend': 'Resent tickets',
  'order.chargeback': 'Chargeback opened',
  'payment.override': 'Marked an order as paid by hand',
  'ticket.transfer': 'Ticket passed to a friend',
  'promo.create': 'Created a promo code',
  'promo.deactivate': 'Switched off a promo code',
  'promo.delete': 'Deleted a promo code',
  'promoter.update': 'Changed a promoter',
  'audience.export': 'Exported the audience (full numbers)',
  'audience.import': 'Imported contacts',
  'contact.reveal': 'Viewed a full phone number',
  'contact.update': 'Edited a contact',
  'contact.opt_out': 'Someone opted out of messages',
  'privacy.deletion_requested': 'Data deletion requested',
  'privacy.deletion_cancelled': 'Data deletion request withdrawn',
  'broadcast.create': 'Created a broadcast',
  'broadcast.update': 'Edited a broadcast',
  'broadcast.cancel': 'Cancelled a broadcast',
  'broadcast.delete': 'Deleted a broadcast',
  'template.create': 'Added a message template',
  'template.update': 'Edited a message template',
  'template.delete': 'Deleted a message template',
  'segment.create': 'Saved a segment',
  'segment.update': 'Edited a segment',
  'segment.delete': 'Deleted a segment',
  'waitlist.notify': 'Messaged a waitlist',
  'waitlist.remove': 'Removed someone from a waitlist',
  'gallery.photos.add': 'Uploaded photos',
  'gallery.photo.delete': 'Deleted a photo',
  'gallery.photo.tag': 'Tagged someone in a photo',
  'gallery.photo.untag': 'Removed a photo tag',
  'gallery.album.update': 'Changed an album',
  'gallery.removal.reject': 'Turned down a photo removal request',
  'feedback.save': 'Guest left feedback',
  'enquiry.update': 'Updated an enquiry',
  'enquiry.delete': 'Deleted an enquiry',
  'loyalty.points.adjust': 'Corrected someone’s points',
  'loyalty.tier.create': 'Added a loyalty tier',
  'loyalty.tier.update': 'Edited a loyalty tier',
  'loyalty.tier.delete': 'Removed a loyalty tier',
  'scanner.device.register': 'Registered a door phone',
  'scanner.manifest.download': 'Door phone saved the offline list',
  'venue.create': 'Added a venue',
  'venue.update': 'Edited a venue',
  'series.create': 'Added a party series',
};

const SETTINGS: Record<string, string> = {
  brand: 'brand details',
  growth: 'referral and share card settings',
  look: 'colours, font or logo',
  sponsors: 'sponsors',
  fees: 'who pays the card fee',
  loyalty: 'loyalty rules',
};

/** "order.refund" → "Refunded an order"; unknown actions stay readable ("Order · refund"). */
export function describeAction(action: string): string {
  const known = ACTIONS[action];
  if (known) return known;
  const [area, ...rest] = action.split('.');
  if (area === 'settings' && rest[0]) return `Changed settings: ${SETTINGS[rest[0]] ?? rest[0]}`;
  if (area === 'referral-reward') return `Referral reward ${rest.join(' ')}`;
  if (area === 'referral') return `Referral ${rest.join(' ').replace(/-/g, ' ')}`;
  const words = (text: string) => text.replace(/[_-]/g, ' ');
  return `${words(area ?? '').replace(/^./, (c) => c.toUpperCase())}${rest.length ? ` · ${words(rest.join(' '))}` : ''}`;
}

export const ROLE_NAMES: Record<Role, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  DOOR_STAFF: 'Door staff',
  PROMOTER: 'Promoter',
};

/** Filters on the activity screen: action name prefixes the API understands. */
export const ACTIVITY_AREAS = [
  { value: '', label: 'Everything' },
  { value: 'order.', label: 'Orders and refunds' },
  { value: 'payment.', label: 'Payment overrides' },
  { value: 'event.', label: 'Parties' },
  { value: 'staff.', label: 'Staff accounts' },
  { value: 'auth.', label: 'Sign-ins' },
  { value: 'settings.', label: 'Settings' },
  { value: 'audience.', label: 'Audience import and export' },
  { value: 'contact.', label: 'Contacts' },
  { value: 'broadcast.', label: 'Broadcasts' },
  { value: 'gallery.', label: 'Gallery' },
  { value: 'loyalty.', label: 'Loyalty' },
  { value: 'promo.', label: 'Promo codes' },
] as const;

// ── Editions side by side ──

export interface EditionMetric {
  key: string;
  label: string;
  value: (row: EditionRow) => number;
  format: (value: number) => string;
}

const share = (part: number, whole: number) => (whole > 0 ? part / whole : 0);
const asPercent = (value: number) => `${Math.round(value * 100)}%`;

export const EDITION_METRICS: EditionMetric[] = [
  { key: 'tickets', label: 'Tickets sold', value: (r) => r.ticketsSold, format: formatCount },
  { key: 'gross', label: 'Gross sales', value: (r) => r.grossKobo, format: formatNairaCompact },
  { key: 'net', label: 'Net (after fees and refunds)', value: (r) => r.netKobo, format: formatNairaCompact },
  {
    key: 'sellThrough',
    label: 'Share of tickets sold',
    value: (r) => share(r.ticketsSold + r.compTickets, r.capacity),
    format: asPercent,
  },
  {
    key: 'checkIn',
    label: 'Check-in rate',
    value: (r) => share(r.checkedIn, r.ticketsTotal),
    format: asPercent,
  },
  {
    key: 'returning',
    label: 'Returning guests',
    value: (r) => share(r.returning, r.people),
    format: asPercent,
  },
  {
    key: 'avgTicket',
    label: 'Average ticket price',
    value: (r) => r.avgTicketKobo,
    format: formatNairaCompact,
  },
  {
    key: 'conversion',
    label: 'Visits that bought',
    value: (r) => share(r.paidVisits, r.visits),
    format: asPercent,
  },
];
