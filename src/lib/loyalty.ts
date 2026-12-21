/** Loyalty helpers (pure, unit-tested). The API decides every point, price and perk. */
import { z } from 'zod';
import type { LoyaltyTier, LoyaltyTierInput, PointsReason } from '@/types/api';

export const pointsText = (points: number) =>
  `${points.toLocaleString('en-NG')} ${Math.abs(points) === 1 ? 'point' : 'points'}`;

/** +120 / −50 (a real minus sign, so it lines up and reads well). */
export function signedPoints(points: number): string {
  return `${points < 0 ? '−' : '+'}${Math.abs(points).toLocaleString('en-NG')}`;
}

/** 1250 → "12.5%". */
export const percentOff = (bps: number) => `${bps / 100}%`;

/** How far along someone is from their tier to the next one, 0 to 100. */
export function tierProgress(points: number, from: number, to: number): number {
  if (to <= from) return 100;
  return Math.min(100, Math.max(0, Math.round(((points - from) / (to - from)) * 100)));
}

/** Everything a tier gives, in the host's words plus what the system does by itself. */
export function tierPerks(
  tier: Pick<LoyaltyTier, 'perks' | 'discountBps' | 'earlyAccessHours' | 'priorityEntry'>,
): string[] {
  return [
    ...(tier.discountBps ? [`${percentOff(tier.discountBps)} off your tickets`] : []),
    ...(tier.earlyAccessHours ? [`Tickets up to ${tier.earlyAccessHours} hours before everyone else`] : []),
    ...(tier.priorityEntry ? ['Priority line at the door'] : []),
    ...tier.perks,
  ];
}

// Plain words for the staff's view of a member's history.
export const POINTS_REASON_LABEL: Record<PointsReason, string> = {
  TICKET_PURCHASE: 'Bought tickets',
  CHECK_IN: 'Came to a party',
  REFERRAL: 'Brought a friend',
  FEEDBACK: 'Gave feedback',
  ADJUSTMENT: 'Changed by staff',
  REVERSAL: 'Order refunded',
};

// ── Admin forms: every box is text ──

const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine(
      (v) => /^\d{1,7}$/.test(v) && Number(v) >= min && Number(v) <= max,
      `A whole number from ${min.toLocaleString('en-NG')} to ${max.toLocaleString('en-NG')}`,
    )
    .transform(Number);

export const loyaltyRulesForm = z
  .object({
    enabled: z.boolean(),
    nairaPerPoint: wholeNumber(1, 100_000),
    checkInPoints: wholeNumber(0, 10_000),
    referralPoints: wholeNumber(0, 10_000),
    feedbackPoints: wholeNumber(0, 10_000),
  })
  .transform(({ nairaPerPoint, ...rest }) => ({ ...rest, koboPerPoint: nairaPerPoint * 100 }));
export type LoyaltyRulesFormValues = z.input<typeof loyaltyRulesForm>;

const optionalNumber = (pattern: RegExp, min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (pattern.test(v) && Number(v) >= min && Number(v) <= max), message)
    .transform((v) => (v === '' ? null : Number(v)));

export const loyaltyTierForm = z
  .object({
    name: z.string().trim().min(2, 'Give the tier a name').max(40, 'Keep it under 40 characters'),
    minPoints: wholeNumber(0, 1_000_000),
    discount: optionalNumber(/^\d{1,2}(\.\d{1,2})?$/, 0, 50, 'A percentage from 0 to 50'),
    earlyAccessHours: optionalNumber(/^\d{1,3}$/, 1, 336, 'Hours from 1 to 336 (two weeks)'),
    priorityEntry: z.boolean(),
    /** One perk per line. */
    perks: z
      .string()
      .transform((v) =>
        v
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      )
      .refine((list) => list.length <= 8, 'Up to 8 perks')
      .refine(
        (list) => list.every((perk) => perk.length >= 2 && perk.length <= 80),
        'Each perk: 2 to 80 characters',
      ),
  })
  .transform(({ discount, ...rest }): LoyaltyTierInput => ({
    ...rest,
    discountBps: discount ? Math.round(discount * 100) : null,
  }));
export type LoyaltyTierFormValues = z.input<typeof loyaltyTierForm>;

export const EMPTY_LOYALTY_TIER: LoyaltyTierFormValues = {
  name: '',
  minPoints: '',
  discount: '',
  earlyAccessHours: '',
  priorityEntry: false,
  perks: '',
};

export function loyaltyTierFormValues(tier: LoyaltyTier): LoyaltyTierFormValues {
  return {
    name: tier.name,
    minPoints: String(tier.minPoints),
    discount: tier.discountBps ? String(tier.discountBps / 100) : '',
    earlyAccessHours: tier.earlyAccessHours?.toString() ?? '',
    priorityEntry: tier.priorityEntry,
    perks: tier.perks.join('\n'),
  };
}

/** Add or take away points by hand. */
export const pointsForm = z.object({
  points: z
    .string()
    .trim()
    .refine((v) => /^[+-]?\d{1,6}$/.test(v) && Number(v) !== 0 && Math.abs(Number(v)) <= 100_000, {
      message: 'A number like 50, or -50 to take points away',
    })
    .transform(Number),
  note: z.string().trim().min(3, 'Say why (at least 3 characters)').max(200),
});
export type PointsFormValues = z.input<typeof pointsForm>;
