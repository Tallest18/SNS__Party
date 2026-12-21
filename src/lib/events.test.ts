import { describe, expect, it } from 'vitest';
import type { PublicEventDetail, PublicTier } from '@/types/api';
import {
  eventJsonLd,
  flyerSize,
  isBuyable,
  maxQuantity,
  serializeJsonLd,
  shareMessage,
  ticketRequestMessage,
} from './events';

const tier = (overrides: Partial<PublicTier> = {}): PublicTier => ({
  id: 't1',
  name: 'VIP',
  description: 'Unlimited cocktails',
  type: 'VIP',
  priceKobo: 5_000_000,
  seatsPerUnit: 1,
  bundle: null,
  minPerOrder: 1,
  maxPerOrder: 4,
  salesStartAt: null,
  salesEndAt: null,
  state: 'ON_SALE',
  lowStock: false,
  earlyAccess: null,
  ...overrides,
});

const christmas: PublicEventDetail = {
  slug: 'sns-mainland-christmas-house-party',
  title: 'SNS Mainland Christmas House Party',
  series: { slug: 'sns', name: 'SNS' },
  editionLabel: 'Christmas',
  theme: 'Christmas House Party',
  tagline: 'Come hungry. Come thirsty. Come ready to vibe.',
  startsAt: '2026-12-19T20:00:00.000Z',
  endsAt: null,
  timezone: 'Africa/Lagos',
  status: 'ON_SALE',
  salesPaused: false,
  minAge: 0,
  flyer: {
    url: '/brand/sns-mainland-christmas-house-party-flyer.jpg',
    alt: 'Flyer',
    width: 904,
    height: 1080,
  },
  area: 'Ikeja',
  city: 'Lagos',
  priceFromKobo: 500_000,
  description: null,
  doorsOpenAt: null,
  dressCode: null,
  whatToBring: [],
  lineup: [],
  faqs: [],
  waitlistEnabled: true,
  maxTicketsPerBuyer: 10,
  venue: {
    area: 'Ikeja',
    city: 'Lagos',
    revealed: false,
    name: null,
    address: null,
    mapUrl: null,
    revealNote: 'The exact address is sent to ticket holders on WhatsApp.',
  },
  tiers: [tier({ name: 'Girls', priceKobo: 500_000 }), tier({ id: 't2', state: 'SOLD_OUT' })],
};

describe('WhatsApp ticket request (interim purchase flow)', () => {
  it('names the event, Lagos date/time, tier, quantity and total', () => {
    const text = ticketRequestMessage(christmas, tier(), 2);
    expect(text).toContain("I'd like 2 × VIP tickets for SNS Mainland Christmas House Party");
    expect(text).toContain('(Sat 19 Dec, 9:00 pm)');
    expect(text).toContain('Total: ₦100,000.');
  });

  it('uses the singular for one ticket', () => {
    expect(ticketRequestMessage(christmas, tier({ name: 'Girls', priceKobo: 500_000 }), 1)).toContain(
      '1 × Girls ticket for',
    );
  });

  it('caps the quantity at the tier limit and what is left', () => {
    expect(maxQuantity(tier({ maxPerOrder: 4 }))).toBe(4);
    expect(maxQuantity(tier({ maxPerOrder: 4, remaining: 2 }))).toBe(2);
    expect(maxQuantity(tier({ maxPerOrder: 4, remaining: 0 }))).toBe(1);
    expect(isBuyable(tier({ state: 'PAUSED' }))).toBe(false);
    expect(isBuyable(tier())).toBe(true);
  });

  it('builds a share message with the link', () => {
    expect(shareMessage(christmas, 'https://sns.ng/e/x')).toMatch(
      /Sat 19 Dec, 9:00 pm\. Get your ticket 👉 https:\/\/sns\.ng\/e\/x$/,
    );
  });
});

describe('JSON-LD for search engines', () => {
  it('describes the event without the hidden address', () => {
    const data = eventJsonLd(christmas, 'https://sns.ng/e/x', 'https://sns.ng');
    expect(data).toMatchObject({
      '@type': 'Event',
      name: 'SNS Mainland Christmas House Party',
      startDate: '2026-12-19T20:00:00.000Z',
      image: ['https://sns.ng/brand/sns-mainland-christmas-house-party-flyer.jpg'],
      location: { name: 'Ikeja, Lagos', address: { addressLocality: 'Ikeja', addressCountry: 'NG' } },
    });
    expect(data.location.address).not.toHaveProperty('streetAddress');
    expect(data.offers.map((o) => [o.price, o.availability])).toEqual([
      ['5000.00', 'https://schema.org/InStock'],
      ['50000.00', 'https://schema.org/SoldOut'],
    ]);
  });

  it('escapes "<" so event text can never close the script tag (XSS)', () => {
    const json = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('flyerSize', () => {
  it('keeps the real aspect ratio and falls back to square', () => {
    expect(flyerSize({ width: 904, height: 1080 })).toEqual({ width: 904, height: 1080 });
    expect(flyerSize({ width: null, height: null })).toEqual({ width: 1080, height: 1080 });
  });
});
