import { describe, expect, it } from 'vitest';
import {
  channelFromCode,
  consentText,
  describeRules,
  EMPTY_SEGMENT,
  insertAt,
  messageForm,
  ownPath,
  parseTags,
  percent,
  segmentForm,
  segmentFormValues,
} from './audience';

describe('small texts', () => {
  it('shows consent, percentages and tags', () => {
    expect(consentText({ whatsapp: true, email: false, sms: true })).toBe('WhatsApp, SMS');
    expect(consentText({ whatsapp: false, email: false, sms: false })).toBe('None');
    expect(percent(3, 4)).toBe('75%');
    expect(percent(0, 0)).toBe('–');
    expect(parseTags(' VIP, lekki crew, vip ,')).toEqual(['vip', 'lekki crew']);
    expect(parseTags('<b>')).toBeNull();
    expect(channelFromCode('w')).toBe('WHATSAPP');
    expect(channelFromCode('zzz')).toBe('EMAIL');
  });
});

describe('segment builder', () => {
  it('sends only the rules that were filled in, with money in kobo', () => {
    const result = segmentForm.safeParse({
      ...EMPTY_SEGMENT,
      name: 'Big spenders',
      attendedMin: '2',
      spentMin: '50,000',
      tags: 'VIP',
    });
    expect(result.data).toEqual({
      name: 'Big spenders',
      rules: { attendedMin: 2, spentMinKobo: 5_000_000, tagsAny: ['vip'] },
    });
  });

  it('opens a saved segment and saves it back unchanged', () => {
    const rules = { inactiveDays: 90, boughtTierType: 'VIP' as const, spentMinKobo: 100_000 };
    expect(segmentForm.parse(segmentFormValues('Lapsed', rules)).rules).toEqual(rules);
  });

  it('needs a rule and sensible numbers', () => {
    expect(segmentForm.safeParse({ ...EMPTY_SEGMENT, name: 'All' }).success).toBe(false);
    for (const bad of [{ attendedMin: '0' }, { inactiveDays: '3' }, { spentMin: '-5' }, { tags: 'a;b' }]) {
      expect(segmentForm.safeParse({ ...EMPTY_SEGMENT, name: 'Bad', ...bad }).success).toBe(false);
    }
  });

  it('explains rules in plain words', () => {
    const events = [{ id: 'e1', title: 'Wet & Wild' }];
    expect(describeRules({ attendedMin: 1, noTicketEventId: 'e1' }, { events })).toEqual([
      'Has come before',
      'No ticket yet for Wet & Wild',
    ]);
    expect(describeRules({})).toEqual(['Everyone']);
  });
});

describe('messages', () => {
  const message = {
    name: 'New party',
    subject: '{{event}} is on sale',
    body: 'Hey {{first_name}}, tickets are out: {{link}} See you!',
    waTemplateName: 'sns_new_party',
    waLanguage: 'en',
    waApproved: false,
  };

  it('accepts our placeholders and refuses typos and layouts WhatsApp rejects', () => {
    expect(messageForm.safeParse(message).success).toBe(true);
    for (const body of [
      'Hey {{frist_name}}, tickets are out',
      '{{first_name}} tickets are out',
      'Tickets are out {{link}}',
      'Hey {{first_name}} {{event}} is out now',
      'Hey {{first_name, tickets are out',
    ]) {
      expect([body, messageForm.safeParse({ ...message, body }).success]).toEqual([body, false]);
    }
    expect(messageForm.safeParse({ ...message, waTemplateName: '', waApproved: true }).success).toBe(false);
  });

  it('puts a placeholder where the cursor is', () => {
    expect(insertAt('Hey, welcome', 3, 'first_name')).toBe('Hey {{first_name}}, welcome');
    expect(insertAt('', 0, 'link')).toBe('{{link}}');
    expect(insertAt('Come toour party', 7, 'event')).toBe('Come to {{event}} our party');
  });

  it('only links to pages on our own site', () => {
    expect(ownPath('/events', 'sns.ng')).toBe('/events');
    expect(ownPath('https://sns.ng/gallery?x=1', 'sns.ng')).toBe('/gallery?x=1');
    expect(ownPath('www.sns.ng', 'sns.ng')).toBe('/');
    for (const bad of ['https://evil.com', '//evil.com', '/\\evil.com', 'sns.ng.evil.com/x', 'events']) {
      expect([bad, ownPath(bad, 'sns.ng')]).toEqual([bad, null]);
    }
  });
});
