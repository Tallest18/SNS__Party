import { describe, expect, it } from 'vitest';
import {
  EMPTY_LOYALTY_TIER,
  loyaltyRulesForm,
  loyaltyTierForm,
  loyaltyTierFormValues,
  percentOff,
  pointsForm,
  signedPoints,
  tierPerks,
  tierProgress,
} from './loyalty';

const tier = {
  id: '1',
  name: 'Inner Circle',
  minPoints: 500,
  perks: ['Free drink'],
  discountBps: 1250,
  earlyAccessHours: 24,
  priorityEntry: true,
};

describe('loyalty helpers', () => {
  it('shows points, percentages and progress in plain words', () => {
    expect(signedPoints(1200)).toBe('+1,200');
    expect(signedPoints(-50)).toBe('−50');
    expect(percentOff(1250)).toBe('12.5%');
    expect(tierProgress(150, 100, 200)).toBe(50);
    expect(tierProgress(250, 100, 200)).toBe(100);
    expect(tierProgress(0, 100, 200)).toBe(0);
  });

  it('lists what the system gives first, then the host’s own perks', () => {
    expect(tierPerks(tier)).toEqual([
      '12.5% off your tickets',
      'Tickets up to 24 hours before everyone else',
      'Priority line at the door',
      'Free drink',
    ]);
    expect(tierPerks({ perks: [], discountBps: null, earlyAccessHours: null, priorityEntry: false })).toEqual(
      [],
    );
  });
});

describe('loyalty forms', () => {
  it('turns naira and percentages into what the API stores', () => {
    const rules = loyaltyRulesForm.parse({
      enabled: true,
      nairaPerPoint: '100',
      checkInPoints: '20',
      referralPoints: '30',
      feedbackPoints: '0',
    });
    expect(rules).toEqual({
      enabled: true,
      koboPerPoint: 10_000,
      checkInPoints: 20,
      referralPoints: 30,
      feedbackPoints: 0,
    });
    expect(loyaltyTierForm.parse({ ...loyaltyTierFormValues(tier), perks: ' Free drink \n\n Hug ' })).toEqual(
      {
        name: 'Inner Circle',
        minPoints: 500,
        discountBps: 1250,
        earlyAccessHours: 24,
        priorityEntry: true,
        perks: ['Free drink', 'Hug'],
      },
    );
  });

  it('empty boxes switch a perk off; impossible values are refused', () => {
    const base = { ...EMPTY_LOYALTY_TIER, name: 'Sugar', minPoints: '0' };
    expect(loyaltyTierForm.parse(base)).toMatchObject({ discountBps: null, earlyAccessHours: null });
    for (const bad of [
      { discount: '51' },
      { discount: '-5' },
      { earlyAccessHours: '400' },
      { minPoints: '1.5' },
    ]) {
      expect(loyaltyTierForm.safeParse({ ...base, ...bad }).success).toBe(false);
    }
  });

  it('points by hand: never zero, always with a reason', () => {
    expect(pointsForm.parse({ points: '-50', note: 'Wrong order' })).toEqual({
      points: -50,
      note: 'Wrong order',
    });
    for (const bad of [
      { points: '0', note: 'why' },
      { points: '5', note: '' },
      { points: '1e5', note: 'why' },
    ]) {
      expect(pointsForm.safeParse(bad).success).toBe(false);
    }
  });
});
