import { describe, expect, it } from 'vitest';
import {
  REFERRAL_COOKIE,
  clickStorageKey,
  normaliseReferralCode,
  readReferralCode,
  referralCookie,
  referralProgressText,
  withoutRefParam,
} from './referral';

describe('referral codes from ?ref=', () => {
  it('accepts 4–16 letters and digits, upper-cased like the API stores them', () => {
    expect(normaliseReferralCode('abc123x')).toBe('ABC123X');
    expect(normaliseReferralCode('  K7M4Q2X ')).toBe('K7M4Q2X');
  });

  it('ignores anything that cannot be a code (it can never carry a price, event or URL)', () => {
    for (const value of [
      null,
      undefined,
      '',
      'abc',
      'A'.repeat(17),
      'ABC-123',
      'ABC 123',
      '<script>',
      'x;y=1',
    ]) {
      expect(normaliseReferralCode(value)).toBeNull();
    }
  });
});

describe('the sns_ref cookie', () => {
  it('lasts 7 days, is first-party (SameSite=Lax) and Secure on https', () => {
    expect(referralCookie('ABC1234', true)).toBe(
      `${REFERRAL_COOKIE}=ABC1234; Max-Age=604800; Path=/; SameSite=Lax; Secure`,
    );
    expect(referralCookie('ABC1234', false)).not.toContain('Secure');
  });

  it('reads the code back and drops a tampered value', () => {
    expect(readReferralCode('sns_csrf=x; sns_ref=ABC1234; other=1')).toBe('ABC1234');
    expect(readReferralCode('sns_ref=abc1234')).toBe('ABC1234');
    expect(readReferralCode('sns_ref=%3Cscript%3E')).toBeUndefined();
    expect(readReferralCode('sns_refx=ABC1234')).toBeUndefined();
    expect(readReferralCode('')).toBeUndefined();
  });

  it('removes ?ref from the address bar so a copied link does not pass on the code', () => {
    expect(withoutRefParam('https://sns.ng/e/wet-and-wild?ref=ABC1234&utm_source=whatsapp#tickets')).toBe(
      '/e/wet-and-wild?utm_source=whatsapp#tickets',
    );
    expect(withoutRefParam('https://sns.ng/e/wet-and-wild?ref=ABC1234')).toBe('/e/wet-and-wild');
    expect(withoutRefParam('https://sns.ng/e/wet-and-wild')).toBeNull();
  });

  it('counts one click per code and party per session', () => {
    expect(clickStorageKey('ABC1234', 'wet-and-wild')).toBe('sns-ref-click:ABC1234:wet-and-wild');
  });
});

describe('referralProgressText', () => {
  const reward = { friendsNeeded: 3, label: 'a free drink at the bar' };

  it('explains that friends count once they are scanned in at the door', () => {
    expect(referralProgressText({ friendsPaid: 0, friendsCheckedIn: 0, reward, rewardStatus: null })).toBe(
      'Bring 3 friends for a free drink at the bar.',
    );
    expect(referralProgressText({ friendsPaid: 2, friendsCheckedIn: 1, reward, rewardStatus: null })).toBe(
      "1 of 3 friends at the party so far: 2 more for a free drink at the bar. 1 friend bought and will count once they're scanned in at the door.",
    );
  });

  it('shows the reward state once earned, and never promises it before the host has checked', () => {
    const earned = { friendsPaid: 3, friendsCheckedIn: 3, reward };
    expect(referralProgressText({ ...earned, rewardStatus: 'PENDING_REVIEW' })).toContain('checking it');
    expect(referralProgressText({ ...earned, rewardStatus: 'APPROVED' })).toContain("You've earned");
    expect(referralProgressText({ ...earned, rewardStatus: 'PAID' })).toContain('You got');
    // A withdrawn or rejected reward falls back to the progress line.
    expect(referralProgressText({ ...earned, friendsCheckedIn: 2, rewardStatus: 'REJECTED' })).toContain(
      '2 of 3 friends',
    );
  });

  it('just counts friends when the party has no reward', () => {
    expect(
      referralProgressText({ friendsPaid: 0, friendsCheckedIn: 0, reward: null, rewardStatus: null }),
    ).toBe('Nobody has bought through your link yet.');
    expect(
      referralProgressText({ friendsPaid: 1, friendsCheckedIn: 0, reward: null, rewardStatus: null }),
    ).toBe('1 friend bought through your link.');
  });
});
