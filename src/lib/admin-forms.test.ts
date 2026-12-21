import { describe, expect, it } from 'vitest';
import {
  brandForm,
  commissionField,
  eventForm,
  nairaAmount,
  pauseSalesForm,
  promoForm,
  promoLimitsForm,
  referralRuleForm,
  shareHeadlineField,
  tierForm,
  venueForm,
  type EventFormValues,
  type PromoFormValues,
  type TierFormValues,
} from './admin-forms';

const event: EventFormValues = {
  seriesId: '0b9d3f3e-1111-4222-8333-444455556666',
  title: 'SNS Mainland Christmas House Party',
  slug: '',
  editionLabel: 'Christmas',
  editionSort: '3',
  theme: 'Christmas House Party',
  tagline: '',
  description: '',
  startsAt: '2026-12-19T21:00',
  endsAt: '',
  doorsOpenAt: '',
  venueId: '',
  venueRevealMode: 'AFTER_PURCHASE',
  venueRevealHoursBefore: '',
  minAge: '0',
  dressCode: '',
  maxTicketsPerBuyer: '10',
  waitlistEnabled: true,
};

const tier: TierFormValues = {
  name: 'VIP',
  description: 'Unlimited cocktails',
  type: 'VIP',
  price: '50,000',
  capacity: '40',
  seatsPerUnit: '1',
  bundleBuyQty: '',
  bundlePayQty: '',
  minPerOrder: '1',
  maxPerOrder: '4',
  salesStartAt: '',
  salesEndAt: '',
  visibility: 'PUBLIC',
  unlockCode: '',
  isActive: true,
  earlyAccessTierId: '',
  earlyAccessHours: '',
};

const issues = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((i) => i.path.join('.')) ?? [];

describe('eventForm', () => {
  it('reads dates as Lagos time and turns empty fields into nulls', () => {
    const result = eventForm.parse(event);
    expect(result).toMatchObject({
      startsAt: '2026-12-19T21:00:00+01:00',
      endsAt: null,
      venueId: null,
      tagline: null,
      editionSort: 3,
      minAge: 0,
    });
    expect(result).not.toHaveProperty('slug'); // empty → the API makes one from the title
  });

  it('checks the order of times and the reveal rule', () => {
    expect(issues(eventForm.safeParse({ ...event, endsAt: '2026-12-19T20:00' }))).toEqual(['endsAt']);
    expect(issues(eventForm.safeParse({ ...event, doorsOpenAt: '2026-12-19T22:00' }))).toEqual([
      'doorsOpenAt',
    ]);
    expect(issues(eventForm.safeParse({ ...event, venueRevealMode: 'HOURS_BEFORE' }))).toEqual([
      'venueRevealHoursBefore',
    ]);
  });

  it('rejects bad slugs and missing dates', () => {
    expect(issues(eventForm.safeParse({ ...event, slug: '../admin' }))).toContain('slug');
    expect(issues(eventForm.safeParse({ ...event, startsAt: '' }))).toContain('startsAt');
    expect(eventForm.parse({ ...event, slug: 'Xmas-Party' }).slug).toBe('xmas-party');
  });
});

describe('tierForm', () => {
  it('converts naira to integer kobo', () => {
    expect(tierForm.parse(tier)).toMatchObject({ priceKobo: 5_000_000, capacity: 40, bundleBuyQty: null });
  });

  it.each([
    ['a one-seat table', { type: 'TABLE', seatsPerUnit: '1' }, 'seatsPerUnit'],
    ['a multi-seat VIP ticket', { seatsPerUnit: '3' }, 'seatsPerUnit'],
    ['max below min', { minPerOrder: '5', maxPerOrder: '2' }, 'maxPerOrder'],
    [
      'a bundle that costs more',
      { type: 'GROUP_BUNDLE', bundleBuyQty: '3', bundlePayQty: '4' },
      'bundlePayQty',
    ],
    ['a short unlock code', { visibility: 'CODE_UNLOCK', unlockCode: 'abc' }, 'unlockCode'],
    ['a fractional price', { price: '50.555' }, 'price'],
  ] as const)('rejects %s', (_label, patch, field) => {
    expect(issues(tierForm.safeParse({ ...tier, ...patch }))).toContain(field);
  });

  it('early access needs a tier, hours and a public sales start', () => {
    const early = { earlyAccessTierId: 'tier-1', earlyAccessHours: '24', salesStartAt: '2026-12-01T12:00' };
    expect(tierForm.parse({ ...tier, ...early })).toMatchObject({
      earlyAccessTierId: 'tier-1',
      earlyAccessHours: 24,
    });
    expect(issues(tierForm.safeParse({ ...tier, ...early, earlyAccessHours: '' }))).toContain(
      'earlyAccessHours',
    );
    expect(issues(tierForm.safeParse({ ...tier, ...early, salesStartAt: '' }))).toContain('salesStartAt');
    // No tier chosen: both are switched off, whatever is left in the hours box.
    expect(tierForm.parse({ ...tier, earlyAccessHours: '24' })).toMatchObject({
      earlyAccessTierId: null,
      earlyAccessHours: null,
    });
  });

  it('upper-cases unlock codes and only sends one when typed', () => {
    expect(tierForm.parse({ ...tier, visibility: 'CODE_UNLOCK', unlockCode: 'sugar-25x' }).unlockCode).toBe(
      'SUGAR-25X',
    );
    expect(tierForm.parse(tier)).not.toHaveProperty('unlockCode');
  });
});

describe('nairaAmount', () => {
  it.each([
    ['5000', 500_000],
    ['₦5,000', 500_000],
    ['49.99', 4_999],
    ['0', 0],
  ])('%s → %i kobo', (input, kobo) => {
    expect(nairaAmount.parse(input)).toBe(kobo);
  });

  it.each(['', 'abc', '-5', '1e5'])('rejects %s', (input) => {
    expect(nairaAmount.safeParse(input).success).toBe(false);
  });
});

describe('venue, brand and pause forms', () => {
  it('only accepts https map links', () => {
    const base = { name: 'Secret Garden', address: '12 Hidden Close, Ikeja', area: 'Ikeja', mapUrl: '' };
    expect(venueForm.parse(base).mapUrl).toBeNull();
    expect(venueForm.safeParse({ ...base, mapUrl: 'http://maps.example.com' }).success).toBe(false);
    expect(venueForm.safeParse({ ...base, mapUrl: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('normalises the WhatsApp number and Instagram handle', () => {
    expect(
      brandForm.parse({
        tagline: '',
        instagramHandle: '@sns.lagos',
        whatsappNumber: '0903 066 9440',
        domain: 'SNS.ng',
      }),
    ).toEqual({
      tagline: null,
      instagramHandle: 'sns.lagos',
      whatsappNumber: '+2349030669440',
      domain: 'sns.ng',
    });
    expect(
      brandForm.safeParse({ tagline: '', instagramHandle: '', whatsappNumber: '0123', domain: '' }).success,
    ).toBe(false);
    expect(
      brandForm.safeParse({ tagline: '', instagramHandle: '', whatsappNumber: '', domain: 'https://sns.ng' })
        .success,
    ).toBe(false);
  });

  it('needs a reason to pause sales', () => {
    expect(pauseSalesForm.safeParse({ reason: ' ' }).success).toBe(false);
    expect(pauseSalesForm.parse({ reason: 'Checking a payment issue' }).reason).toBe(
      'Checking a payment issue',
    );
  });
});

describe('promoForm', () => {
  const promo: PromoFormValues = {
    code: '',
    eventId: '',
    discountType: 'PERCENT',
    percentOff: '10',
    amountOff: '',
    tierIds: [],
    description: '',
    maxUses: '',
    maxUsesPerBuyer: '1',
    startsAt: '',
    expiresAt: '',
    promoterId: '',
  };
  const eventId = '0b9d3f3e-1111-4222-8333-444455556666';

  it('leaves the code out so the API generates a long random one', () => {
    expect(promoForm.parse(promo)).toEqual({
      eventId: null,
      discountType: 'PERCENT',
      percentOff: 10,
      description: null,
      maxUses: null,
      maxUsesPerBuyer: 1,
      startsAt: null,
      expiresAt: null,
      promoterId: null,
    });
  });

  it('sends a custom code upper-case, a fixed discount in kobo and tiers only with a party', () => {
    const result = promoForm.parse({
      ...promo,
      code: 'wetwild10',
      eventId,
      discountType: 'FIXED',
      amountOff: '5,000',
      tierIds: ['t1'],
      expiresAt: '2026-12-19T21:00',
    });
    expect(result).toMatchObject({
      code: 'WETWILD10',
      eventId,
      amountOffKobo: 500_000,
      tierIds: ['t1'],
      expiresAt: '2026-12-19T21:00:00+01:00',
    });
    expect(result).not.toHaveProperty('percentOff');
  });

  it.each([
    ['a short custom code', { code: 'abc' }, 'code'],
    ['0% off', { percentOff: '0' }, 'percentOff'],
    ['over 100% off', { percentOff: '101' }, 'percentOff'],
    ['a tiny fixed discount', { discountType: 'FIXED' as const, amountOff: '50' }, 'amountOff'],
    ['tiers without a party', { tierIds: ['t1'] }, 'tierIds'],
    [
      'an expiry before the start',
      { startsAt: '2026-12-19T21:00', expiresAt: '2026-12-18T21:00' },
      'expiresAt',
    ],
  ])('rejects %s', (_label, change, path) => {
    expect(issues(promoForm.safeParse({ ...promo, ...change }))).toContain(path);
  });

  it('edits only limits, dates, promoter and note', () => {
    expect(
      promoLimitsForm.parse({
        description: '',
        maxUses: '100',
        maxUsesPerBuyer: '',
        startsAt: '',
        expiresAt: '',
        promoterId: eventId,
      }),
    ).toEqual({
      description: null,
      maxUses: 100,
      maxUsesPerBuyer: null,
      startsAt: null,
      expiresAt: null,
      promoterId: eventId,
    });
  });
});

describe('growth settings forms', () => {
  it('reads the referral rule', () => {
    expect(
      referralRuleForm.parse({
        enabled: true,
        friendsNeeded: '3',
        reward: 'DRINK_VOUCHER',
        label: ' a free drink ',
      }),
    ).toEqual({ enabled: true, friendsNeeded: 3, reward: 'DRINK_VOUCHER', label: 'a free drink' });
    expect(
      issues(
        referralRuleForm.safeParse({
          enabled: true,
          friendsNeeded: '0',
          reward: 'DRINK_VOUCHER',
          label: 'x',
        }),
      ),
    ).toEqual(expect.arrayContaining(['friendsNeeded', 'label']));
  });

  it('only allows {event} and {theme} in the share headline', () => {
    expect(shareHeadlineField.safeParse("I'm pulling up to {event}").success).toBe(true);
    expect(shareHeadlineField.safeParse('{theme} with SNS').success).toBe(true);
    expect(shareHeadlineField.safeParse('Hi {name}!').success).toBe(false);
    expect(shareHeadlineField.safeParse('Hey {').success).toBe(false);
  });

  it('turns a commission percentage into basis points', () => {
    expect(commissionField.parse('5')).toBe(500);
    expect(commissionField.parse('7.5')).toBe(750);
    expect(commissionField.parse('')).toBeNull();
    expect(commissionField.safeParse('51').success).toBe(false);
    expect(commissionField.safeParse('-1').success).toBe(false);
  });
});
