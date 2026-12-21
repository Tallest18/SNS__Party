/**
 * Display and form helpers for Audience and Broadcasts. Pure and unit-tested in audience.test.ts.
 * The API applies every rule (consent, masking, limits); these only decide what to show and send.
 */
import { z } from 'zod';
import type {
  BroadcastStatus,
  ChannelConsent,
  ContactSource,
  MarketingChannel,
  SegmentRules,
  TierType,
} from '@/types/api';
import { formatNaira, nairaToKobo } from './utils';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'blue' | 'pink';

export const CHANNELS: MarketingChannel[] = ['WHATSAPP', 'EMAIL', 'SMS'];
export const CHANNEL_LABEL: Record<MarketingChannel, string> = {
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  SMS: 'SMS',
};
export const CHANNEL_KEY = { WHATSAPP: 'whatsapp', EMAIL: 'email', SMS: 'sms' } as const;

export const SOURCE_LABEL: Record<ContactSource, string> = {
  CHECKOUT: 'Bought a ticket',
  WAITLIST: 'Waitlist',
  IMPORT: 'Imported list',
  PARTNER_FORM: 'Partner form',
  SUBSCRIBE: 'Signed up on the site',
  REFERRAL: 'Friend’s ticket',
  OTP_LOGIN: 'Signed in',
  MANUAL: 'Added by staff',
  SEED: 'Demo data',
};

export const TIER_TYPE_LABEL: Record<TierType, string> = {
  EARLY_BIRD: 'Early bird',
  REGULAR: 'Regular',
  VIP: 'VIP',
  TABLE: 'Table',
  GROUP_BUNDLE: 'Group bundle',
};

export const BROADCAST_STATUS_LABEL: Record<BroadcastStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  SENDING: 'Sending…',
  SENT: 'Sent',
  CANCELLED: 'Cancelled',
  FAILED: 'Stopped',
};
export const BROADCAST_STATUS_TONE: Record<BroadcastStatus, Tone> = {
  DRAFT: 'neutral',
  SCHEDULED: 'blue',
  SENDING: 'warning',
  SENT: 'success',
  CANCELLED: 'neutral',
  FAILED: 'danger',
};

/** "WhatsApp, email" or "None". */
export function consentText(consent: ChannelConsent): string {
  const yes = CHANNELS.filter((c) => consent[CHANNEL_KEY[c]]).map((c) => CHANNEL_LABEL[c]);
  return yes.length > 0 ? yes.join(', ') : 'None';
}

/** 3 of 4 → "75%". An empty total is "–", never NaN. */
export function percent(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : '–';
}

export const people = (n: number) => `${n.toLocaleString('en-NG')} ${n === 1 ? 'person' : 'people'}`;

// ── Tags ──

const TAG = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,29}$/u;

/** "VIP, Lekki crew" → ["vip", "lekki crew"]. null = something in there isn't a valid tag. */
export function parseTags(text: string): string[] | null {
  const tags = [
    ...new Set(
      text
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  return tags.length <= 20 && tags.every((t) => TAG.test(t)) ? tags : null;
}

// ── Segments ──

interface Named {
  id: string;
  title?: string;
  name?: string;
}

/** The rules of a segment in plain words. */
export function describeRules(
  rules: SegmentRules,
  lookup: { events: Named[]; loyaltyTiers?: Named[] } = { events: [] },
): string[] {
  const party = (id: string) => lookup.events.find((e) => e.id === id)?.title ?? 'a party';
  const out: string[] = [];
  if (rules.attendedMin !== undefined) {
    out.push(rules.attendedMin === 1 ? 'Has come before' : `Came to ${rules.attendedMin} or more parties`);
  }
  if (rules.inactiveDays !== undefined) {
    out.push(`Has come before, but not in the last ${rules.inactiveDays} days`);
  }
  if (rules.boughtTierType) out.push(`Bought a ${TIER_TYPE_LABEL[rules.boughtTierType]} ticket`);
  if (rules.hasTicketEventId) out.push(`Has a ticket for ${party(rules.hasTicketEventId)}`);
  if (rules.noTicketEventId) out.push(`No ticket yet for ${party(rules.noTicketEventId)}`);
  if (rules.attendedEventId) out.push(`Came to ${party(rules.attendedEventId)}`);
  if (rules.waitlistEventId) out.push(`On the waitlist for ${party(rules.waitlistEventId)}`);
  if (rules.tagsAny) out.push(`Tagged ${rules.tagsAny.join(' or ')}`);
  if (rules.loyaltyTierId) {
    const tier = lookup.loyaltyTiers?.find((t) => t.id === rules.loyaltyTierId)?.name;
    out.push(`In the ${tier ?? 'chosen'} loyalty tier`);
  }
  if (rules.spentMinKobo !== undefined) out.push(`Spent ${formatNaira(rules.spentMinKobo)} or more`);
  if (rules.source) out.push(`Joined through: ${SOURCE_LABEL[rules.source].toLowerCase()}`);
  return out.length > 0 ? out : ['Everyone'];
}

const wholeNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d{1,5}$/.test(v) && Number(v) >= min && Number(v) <= max), message);

/** The segment builder: every box is text; empty = the rule is off. */
export const segmentForm = z
  .object({
    name: z.string().trim().min(2, 'Give it a name').max(60, 'Keep the name under 60 characters'),
    attendedMin: wholeNumber(1, 50, 'A number from 1 to 50'),
    inactiveDays: wholeNumber(7, 1095, 'A number of days from 7 to 1095'),
    boughtTierType: z.string(),
    hasTicketEventId: z.string(),
    noTicketEventId: z.string(),
    attendedEventId: z.string(),
    waitlistEventId: z.string(),
    tags: z.string().refine((v) => {
      const tags = parseTags(v);
      return tags !== null && tags.length <= 10;
    }, 'Up to 10 tags, separated by commas (letters, numbers, spaces and dashes)'),
    loyaltyTierId: z.string(),
    spentMin: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{1,3}(,?\d{3})*$/.test(v), 'An amount in naira, like 50,000'),
    source: z.string(),
  })
  .transform((v): { name: string; rules: SegmentRules } => {
    const tags = parseTags(v.tags) ?? [];
    const spent = Number(v.spentMin.replace(/,/g, ''));
    return {
      name: v.name,
      rules: {
        ...(v.attendedMin ? { attendedMin: Number(v.attendedMin) } : {}),
        ...(v.inactiveDays ? { inactiveDays: Number(v.inactiveDays) } : {}),
        ...(v.boughtTierType ? { boughtTierType: v.boughtTierType as TierType } : {}),
        ...(v.hasTicketEventId ? { hasTicketEventId: v.hasTicketEventId } : {}),
        ...(v.noTicketEventId ? { noTicketEventId: v.noTicketEventId } : {}),
        ...(v.attendedEventId ? { attendedEventId: v.attendedEventId } : {}),
        ...(v.waitlistEventId ? { waitlistEventId: v.waitlistEventId } : {}),
        ...(tags.length > 0 ? { tagsAny: tags } : {}),
        ...(v.loyaltyTierId ? { loyaltyTierId: v.loyaltyTierId } : {}),
        ...(spent > 0 ? { spentMinKobo: nairaToKobo(spent) } : {}),
        ...(v.source ? { source: v.source as ContactSource } : {}),
      },
    };
  })
  .refine((v) => Object.keys(v.rules).length > 0, { path: ['name'], message: 'Choose at least one rule' });
export type SegmentFormValues = z.input<typeof segmentForm>;

export const EMPTY_SEGMENT: SegmentFormValues = {
  name: '',
  attendedMin: '',
  inactiveDays: '',
  boughtTierType: '',
  hasTicketEventId: '',
  noTicketEventId: '',
  attendedEventId: '',
  waitlistEventId: '',
  tags: '',
  loyaltyTierId: '',
  spentMin: '',
  source: '',
};

export function segmentFormValues(name: string, rules: SegmentRules): SegmentFormValues {
  return {
    name,
    attendedMin: rules.attendedMin?.toString() ?? '',
    inactiveDays: rules.inactiveDays?.toString() ?? '',
    boughtTierType: rules.boughtTierType ?? '',
    hasTicketEventId: rules.hasTicketEventId ?? '',
    noTicketEventId: rules.noTicketEventId ?? '',
    attendedEventId: rules.attendedEventId ?? '',
    waitlistEventId: rules.waitlistEventId ?? '',
    tags: rules.tagsAny?.join(', ') ?? '',
    loyaltyTierId: rules.loyaltyTierId ?? '',
    spentMin: rules.spentMinKobo === undefined ? '' : String(Math.round(rules.spentMinKobo / 100)),
    source: rules.source ?? '',
  };
}

// ── Messages ──

export const PLACEHOLDERS = ['first_name', 'event', 'date', 'link'] as const;
const PLACEHOLDER_TEXT = /\{\{\s*(first_name|event|date|link)\s*\}\}/g;

const noStrayBraces = (text: string) => !/\{\{|\}\}/.test(text.replace(PLACEHOLDER_TEXT, ''));

/** Same rules as the API (and Meta): checked here so the host sees the problem while typing. */
export const messageForm = z
  .object({
    name: z.string().trim().min(3, 'Give it a name (3+ characters)').max(60),
    subject: z
      .string()
      .trim()
      .max(120, 'Keep the subject under 120 characters')
      .refine(noStrayBraces, 'Only {{first_name}}, {{event}}, {{date}} and {{link}} work here'),
    body: z
      .string()
      .trim()
      .min(10, 'Write at least 10 characters')
      .max(1000, 'Keep it under 1,000 characters')
      .refine(noStrayBraces, 'Only {{first_name}}, {{event}}, {{date}} and {{link}} work here')
      .refine(
        (v) => !/^\{\{[^}]*\}\}|\{\{[^}]*\}\}$|\}\}\s*\{\{/.test(v),
        "Don't start or end with a {{…}}, or put two next to each other (WhatsApp refuses those)",
      ),
    waTemplateName: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]*$/, 'Lower-case letters, numbers and underscores, exactly as in WhatsApp Manager'),
    waLanguage: z
      .string()
      .trim()
      .regex(/^[a-z]{2,3}(_[A-Z]{2})?$/, 'A language code like en or en_GB'),
    waApproved: z.boolean(),
  })
  .refine((v) => !v.waApproved || v.waTemplateName !== '', {
    path: ['waTemplateName'],
    message: 'Enter the template name from WhatsApp Manager',
  });
export type MessageFormValues = z.input<typeof messageForm>;

/** Adds a placeholder where the cursor is, with a space around it when it would touch a word. */
export function insertAt(text: string, position: number, placeholder: string): string {
  const before = text.slice(0, position);
  const after = text.slice(position);
  const left = before && !/\s$/.test(before) ? ' ' : '';
  const right = after && !/^[\s.,!?]/.test(after) ? ' ' : '';
  return `${before}${left}{{${placeholder}}}${right}${after}`;
}

/** A page on our own site, as the host types it: "/events", "sns.ng/events" or a full link to our site. */
export function ownPath(value: string, siteDomain: string): string | null {
  const text = value.trim();
  const withoutSite = text.replace(
    new RegExp(`^(https?://)?(www\\.)?${siteDomain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=/|$)`, 'i'),
    '',
  );
  const path = withoutSite === '' ? '/' : withoutSite;
  return /^\/(?![/\\])[^\s\\<>"']*$/.test(path) && path.length <= 300 ? path : null;
}

// ── Links in messages ──

/** `/u/<token>?c=e`: which channel an unsubscribe link is about. Email when it isn't clear. */
export function channelFromCode(code: string | null | undefined): MarketingChannel {
  return code === 'w' ? 'WHATSAPP' : code === 's' ? 'SMS' : 'EMAIL';
}
export const UNSUBSCRIBE_TOKEN = /^[A-Za-z0-9_-]{46}$/;
