import { describe, expect, it } from 'vitest';
import type { EditionRow } from '@/types/api';
import {
  describeAction,
  EDITION_METRICS,
  formatCount,
  formatNairaCompact,
  niceMax,
  percent,
  shortDay,
} from './analytics';

describe('chart scales and number formats', () => {
  it('rounds an axis up to a clean number', () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(130)).toBe(200);
    expect(niceMax(2_100)).toBe(2_500);
    expect(niceMax(4_200_000)).toBe(5_000_000);
  });

  it('writes counts, money and shares the way the dashboard shows them', () => {
    expect(formatCount(1_284)).toBe('1,284');
    expect(formatCount(12_900)).toBe('12.9k');
    expect(formatCount(1_200_000)).toBe('1.2m');
    expect(formatNairaCompact(95_000)).toBe('₦950');
    expect(formatNairaCompact(4_500_000)).toBe('₦45k');
    expect(formatNairaCompact(120_000_000)).toBe('₦1.2m');
    expect(percent(1, 3)).toBe('33%');
    expect(percent(1, 500)).toBe('<1%');
    expect(percent(3, 0)).toBe('–');
    expect(shortDay('2026-12-19')).toBe('19 Dec');
  });
});

describe('activity log labels', () => {
  it('turns action names into plain English, and never hides an unknown one', () => {
    expect(describeAction('payment.override')).toBe('Marked an order as paid by hand');
    expect(describeAction('settings.fees')).toBe('Changed settings: who pays the card fee');
    expect(describeAction('referral-reward.approve')).toBe('Referral reward approve');
    expect(describeAction('something_new.did_this')).toBe('Something new · did this');
  });
});

describe('editions side by side', () => {
  const row: EditionRow = {
    id: '1',
    title: 'SNS Wet & Wild',
    editionLabel: '2.0',
    startsAt: '2026-11-21T20:00:00.000Z',
    isPast: true,
    capacity: 200,
    ticketsSold: 150,
    compTickets: 10,
    checkedIn: 120,
    ticketsTotal: 160,
    orders: 90,
    grossKobo: 150_000_000,
    netKobo: 140_000_000,
    avgTicketKobo: 1_000_000,
    visits: 1_000,
    paidVisits: 80,
    people: 140,
    returning: 35,
  };
  const value = (key: string) => {
    const metric = EDITION_METRICS.find((m) => m.key === key)!;
    return metric.format(metric.value(row));
  };

  it('works out each measure from the same row', () => {
    expect(value('tickets')).toBe('150');
    expect(value('gross')).toBe('₦1.5m');
    expect(value('sellThrough')).toBe('80%');
    expect(value('checkIn')).toBe('75%');
    expect(value('returning')).toBe('25%');
    expect(value('conversion')).toBe('8%');
  });
});
