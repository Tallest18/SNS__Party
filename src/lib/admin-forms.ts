/**
 * Admin form schemas (React Hook Form + Zod). Inputs are the raw strings/booleans from the form;
 * outputs are ready-to-send API bodies (integer kobo, ISO dates with the Lagos offset).
 * The backend re-validates everything: these only give instant feedback.
 */
import { z } from 'zod';
import type {
  BrandSettings,
  EventInput,
  PromoCreateInput,
  PromoUpdateInput,
  ReferralRule,
  TierInput,
  VenueInput,
} from '@/types/api';
import { normalizePhone } from './phone';
import { fromLagosInputValue, nairaToKobo } from './utils';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** "" → null, otherwise trimmed text (lets admins clear a field). */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    .transform((v) => (v === '' ? null : v));

const wholeNumber = (min: number, max: number, label = 'a whole number') =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `Enter ${label}`)
    .transform(Number)
    .refine((n) => n >= min && n <= max, `Must be between ${min} and ${max}`);

const optionalWholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine(
      (v) => v === '' || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max),
      `Between ${min} and ${max}`,
    )
    .transform((v) => (v === '' ? null : Number(v)));

const lagosDateTime = z
  .string()
  .trim()
  .regex(LOCAL_DATETIME, 'Pick a date and time')
  .transform((v) => fromLagosInputValue(v) as string);

const optionalLagosDateTime = z
  .string()
  .trim()
  .refine((v) => v === '' || LOCAL_DATETIME.test(v), 'Pick a date and time')
  .transform((v) => fromLagosInputValue(v));

/** Naira as typed ("5000", "5,000", "₦5,000.50") → integer kobo. */
export const nairaAmount = z
  .string()
  .trim()
  .transform((v) => v.replace(/[₦,\s]/g, ''))
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), 'Enter an amount in naira, e.g. 5000')
  .transform((v) => nairaToKobo(Number(v)))
  .refine((kobo) => kobo <= 100_000_000_00, 'That price is too high');

// ── Events ──

export const eventForm = z
  .object({
    seriesId: z.string().min(1, 'Choose a series'),
    title: z.string().trim().min(3, 'At least 3 characters').max(120),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        (v) => v === '' || (SLUG.test(v) && v.length >= 3 && v.length <= 80),
        'Lowercase letters, numbers and dashes',
      ),
    editionLabel: z.string().trim().min(1, 'e.g. 3.0 or Christmas').max(20),
    editionSort: wholeNumber(0, 100_000),
    theme: optionalText(80),
    tagline: optionalText(160),
    description: optionalText(5000),
    startsAt: lagosDateTime,
    endsAt: optionalLagosDateTime,
    doorsOpenAt: optionalLagosDateTime,
    venueId: z.string(),
    venueRevealMode: z.enum(['PUBLIC', 'AFTER_PURCHASE', 'HOURS_BEFORE']),
    venueRevealHoursBefore: optionalWholeNumber(1, 168),
    minAge: wholeNumber(0, 99),
    dressCode: optionalText(200),
    maxTicketsPerBuyer: wholeNumber(1, 50),
    waitlistEnabled: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.endsAt && v.endsAt <= v.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Must be after the start time' });
    }
    if (v.doorsOpenAt && v.doorsOpenAt > v.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['doorsOpenAt'], message: 'Doors must open before the start' });
    }
    if (v.venueRevealMode === 'HOURS_BEFORE' && !v.venueRevealHoursBefore) {
      ctx.addIssue({ code: 'custom', path: ['venueRevealHoursBefore'], message: 'How many hours before?' });
    }
  })
  .transform(({ slug, venueId, ...rest }): EventInput => ({
    ...rest,
    ...(slug ? { slug } : {}),
    venueId: venueId === '' ? null : venueId,
  }));
export type EventFormValues = z.input<typeof eventForm>;

// ── Tiers ──

export const tierForm = z
  .object({
    name: z.string().trim().min(2, 'At least 2 characters').max(60),
    description: optionalText(400),
    type: z.enum(['EARLY_BIRD', 'REGULAR', 'VIP', 'TABLE', 'GROUP_BUNDLE']),
    price: nairaAmount,
    capacity: wholeNumber(0, 100_000),
    seatsPerUnit: wholeNumber(1, 30),
    bundleBuyQty: optionalWholeNumber(2, 50),
    bundlePayQty: optionalWholeNumber(1, 49),
    minPerOrder: wholeNumber(1, 50),
    maxPerOrder: wholeNumber(1, 50),
    salesStartAt: optionalLagosDateTime,
    salesEndAt: optionalLagosDateTime,
    visibility: z.enum(['PUBLIC', 'HIDDEN', 'CODE_UNLOCK']),
    unlockCode: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === '' || /^[A-Z0-9-]{6,40}$/.test(v), '6–40 letters, numbers or dashes'),
    isActive: z.boolean(),
    /** Early access for members of this loyalty tier and above. '' = nobody. */
    earlyAccessTierId: z.string(),
    earlyAccessHours: optionalWholeNumber(1, 336),
  })
  .superRefine((v, ctx) => {
    if (v.maxPerOrder < v.minPerOrder) {
      ctx.addIssue({ code: 'custom', path: ['maxPerOrder'], message: 'Must be at least the minimum' });
    }
    if (v.type === 'TABLE' && v.seatsPerUnit < 2) {
      ctx.addIssue({ code: 'custom', path: ['seatsPerUnit'], message: 'A table seats at least 2' });
    }
    if (v.type !== 'TABLE' && v.seatsPerUnit !== 1) {
      ctx.addIssue({ code: 'custom', path: ['seatsPerUnit'], message: 'Only tables seat more than 1' });
    }
    if (v.type === 'GROUP_BUNDLE' && !(v.bundleBuyQty && v.bundlePayQty && v.bundleBuyQty > v.bundlePayQty)) {
      ctx.addIssue({
        code: 'custom',
        path: ['bundlePayQty'],
        message: '"Buy N, pay for M" needs N bigger than M',
      });
    }
    if (v.salesStartAt && v.salesEndAt && v.salesEndAt <= v.salesStartAt) {
      ctx.addIssue({ code: 'custom', path: ['salesEndAt'], message: 'Sales must end after they start' });
    }
    if (v.earlyAccessTierId && !v.earlyAccessHours) {
      ctx.addIssue({ code: 'custom', path: ['earlyAccessHours'], message: 'How many hours earlier?' });
    }
    if (v.earlyAccessTierId && !v.salesStartAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['salesStartAt'],
        message: 'Early access needs a time when sales start for everyone',
      });
    }
  })
  .transform(({ price, unlockCode, bundleBuyQty, bundlePayQty, ...rest }): TierInput => ({
    ...rest,
    earlyAccessTierId: rest.earlyAccessTierId || null,
    earlyAccessHours: rest.earlyAccessTierId ? rest.earlyAccessHours : null,
    priceKobo: price,
    bundleBuyQty: rest.type === 'GROUP_BUNDLE' ? bundleBuyQty : null,
    bundlePayQty: rest.type === 'GROUP_BUNDLE' ? bundlePayQty : null,
    ...(unlockCode ? { unlockCode } : {}),
  }));
export type TierFormValues = z.input<typeof tierForm>;

// ── Venues ──

export const venueForm = z
  .object({
    name: z.string().trim().min(2, 'At least 2 characters').max(100),
    address: z.string().trim().min(5, 'Enter the full address').max(300),
    area: optionalText(80),
    mapUrl: z
      .string()
      .trim()
      .refine((v) => v === '' || /^https:\/\/[^\s]+$/.test(v), 'Map links must start with https://')
      .transform((v) => (v === '' ? null : v)),
  })
  .transform((v): VenueInput => v);
export type VenueFormValues = z.input<typeof venueForm>;

// ── Settings ──

export const brandForm = z
  .object({
    tagline: optionalText(120),
    instagramHandle: z
      .string()
      .trim()
      .refine((v) => v === '' || /^@?[A-Za-z0-9._]{1,30}$/.test(v), 'Letters, numbers, dots and underscores')
      .transform((v) => (v === '' ? null : v.replace(/^@/, ''))),
    whatsappNumber: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || normalizePhone(v) !== null,
        'Enter a valid WhatsApp number, e.g. 0903 066 9440',
      )
      .transform((v) => (v === '' ? null : normalizePhone(v))),
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        (v) => v === '' || /^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/.test(v),
        'Like sns.ng (no https://)',
      )
      .transform((v) => (v === '' ? null : v)),
  })
  .transform((v): Partial<BrandSettings> => v);
export type BrandFormValues = z.input<typeof brandForm>;

export const pauseSalesForm = z.object({
  reason: z.string().trim().min(3, 'Give a short reason (it goes in the audit log)').max(300),
});

// ── Growth (Phase 5) ──

const promoLimits = {
  description: optionalText(200),
  /** "" = no overall limit. */
  maxUses: optionalWholeNumber(1, 100_000),
  /** "" = no per-buyer limit. */
  maxUsesPerBuyer: optionalWholeNumber(1, 50),
  startsAt: optionalLagosDateTime,
  expiresAt: optionalLagosDateTime,
  /** "" = no promoter. */
  promoterId: z.string().transform((v) => (v === '' ? null : v)),
};

function promoDatesInOrder(v: { startsAt: string | null; expiresAt: string | null }, ctx: z.RefinementCtx) {
  if (v.startsAt && v.expiresAt && v.expiresAt <= v.startsAt) {
    ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'The code must start before it expires' });
  }
}

/** New promo code. The code, party and discount can't be changed later (make a new code instead). */
export const promoForm = z
  .object({
    /** Leave empty for a long random code (best: it can't be guessed). */
    code: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === '' || /^[A-Z0-9-]{6,30}$/.test(v), '6–30 letters, numbers or dashes'),
    /** "" = every party. */
    eventId: z.string(),
    discountType: z.enum(['PERCENT', 'FIXED']),
    percentOff: z.string().trim(),
    amountOff: z.string().trim(),
    tierIds: z.array(z.string()),
    ...promoLimits,
  })
  .superRefine((v, ctx) => {
    if (v.discountType === 'PERCENT') {
      const n = Number(v.percentOff);
      if (!/^\d{1,3}$/.test(v.percentOff) || n < 1 || n > 100) {
        ctx.addIssue({ code: 'custom', path: ['percentOff'], message: 'Between 1 and 100' });
      }
    } else {
      const parsed = nairaAmount.safeParse(v.amountOff);
      if (!parsed.success || parsed.data < 10_000 || parsed.data > 100_000_000) {
        ctx.addIssue({ code: 'custom', path: ['amountOff'], message: 'Between ₦100 and ₦1,000,000' });
      }
    }
    if (v.tierIds.length > 0 && v.eventId === '') {
      ctx.addIssue({ code: 'custom', path: ['tierIds'], message: 'Choose the party first' });
    }
    promoDatesInOrder(v, ctx);
  })
  .transform(
    ({ code, eventId, discountType, percentOff, amountOff, tierIds, ...limits }): PromoCreateInput => ({
      ...(code ? { code } : {}),
      eventId: eventId === '' ? null : eventId,
      discountType,
      ...(discountType === 'PERCENT'
        ? { percentOff: Number(percentOff) }
        : { amountOffKobo: nairaAmount.parse(amountOff) }),
      ...(eventId !== '' && tierIds.length > 0 ? { tierIds } : {}),
      ...limits,
    }),
  );
export type PromoFormValues = z.input<typeof promoForm>;

/** Editing a promo code: only its limits, dates, promoter and description. */
export const promoLimitsForm = z
  .object(promoLimits)
  .superRefine(promoDatesInOrder)
  .transform((v): PromoUpdateInput => v);
export type PromoLimitsFormValues = z.input<typeof promoLimitsForm>;

export const REWARD_LABELS: Record<ReferralRule['reward'], string> = {
  DRINK_VOUCHER: 'Drink voucher',
  TICKET_REFUND: 'Ticket money back',
};

/** "Bring N friends who come → reward". */
export const referralRuleForm = z
  .object({
    enabled: z.boolean(),
    friendsNeeded: wholeNumber(1, 50),
    reward: z.enum(['DRINK_VOUCHER', 'TICKET_REFUND']),
    label: z.string().trim().min(3, 'At least 3 characters').max(80, 'At most 80 characters'),
  })
  .transform((v): ReferralRule => v);
export type ReferralRuleFormValues = z.input<typeof referralRuleForm>;

export function referralRuleFormValues(rule: ReferralRule): ReferralRuleFormValues {
  return { ...rule, friendsNeeded: String(rule.friendsNeeded) };
}

/** The share-card headline: only {event} and {theme} can go in curly brackets. */
export const shareHeadlineField = z
  .string()
  .trim()
  .min(5, 'At least 5 characters')
  .max(80, 'At most 80 characters')
  .refine(
    (v) => v.replace(/\{(event|theme)\}/g, '').match(/[{}]/) === null,
    'Only {event} and {theme} can go in curly brackets',
  );

/** Promoter commission as a percentage ("5", "7.5") → basis points; "" = none. */
export const commissionField = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || (/^\d{1,2}(\.\d{1,2})?$/.test(v) && Number(v) <= 50),
    'A percentage from 0 to 50, e.g. 5 or 7.5',
  )
  .transform((v) => (v === '' ? null : Math.round(Number(v) * 100)));
