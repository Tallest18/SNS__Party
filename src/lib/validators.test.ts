import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePhone, whatsappLink } from './phone';
import {
  acceptInviteForm,
  checkoutDetailsForm,
  codeField,
  leaderboardNameField,
  otpRequestForm,
  phoneField,
  recoveryCodeForm,
  staffLoginForm,
  waitlistForm,
} from './validators';

describe('phone numbers (same rules as the backend)', () => {
  it.each([
    ['08031234567', '+2348031234567'],
    ['0803 123 4567', '+2348031234567'],
    ['2348031234567', '+2348031234567'],
    ['+234 (0) 803 123 4567', '+2348031234567'],
    ['+44 7911 123456', '+447911123456'],
  ])('%s → %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
    expect(phoneField.parse(input)).toBe(expected);
  });

  it('rejects invalid numbers with a helpful message', () => {
    const result = phoneField.safeParse('12345');
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain('0803 123 4567');
  });

  it('masks numbers for staff views and builds wa.me links', () => {
    expect(maskPhone('+2348034524521')).toBe('+234 803 *** 4521');
    expect(whatsappLink('+2348031234567', 'Hi SNS')).toBe('https://wa.me/2348031234567?text=Hi%20SNS');
  });
});

describe('forms', () => {
  it('staff login normalises the email', () => {
    expect(staffLoginForm.parse({ email: ' Host@SNS.ng ', password: 'x' }).email).toBe('host@sns.ng');
    expect(staffLoginForm.safeParse({ email: 'nope', password: '' }).success).toBe(false);
  });

  it('OTP request needs a phone for WhatsApp/SMS and an email for EMAIL', () => {
    expect(otpRequestForm.safeParse({ channel: 'WHATSAPP', phone: '0803 123 4567' }).success).toBe(true);
    expect(otpRequestForm.safeParse({ channel: 'EMAIL', email: 'a@b.co' }).success).toBe(true);
    expect(otpRequestForm.safeParse({ channel: 'EMAIL', phone: '08031234567' }).success).toBe(false);
  });

  it('invite acceptance enforces the password policy and confirmation', () => {
    expect(acceptInviteForm.safeParse({ password: 'short', confirmPassword: 'short' }).success).toBe(false);
    expect(
      acceptInviteForm.safeParse({ password: 'wet-and-wild-2.0!', confirmPassword: 'wet-and-wild-2.0?' })
        .success,
    ).toBe(false);
    expect(
      acceptInviteForm.safeParse({ password: 'wet-and-wild-2.0!', confirmPassword: 'wet-and-wild-2.0!' })
        .success,
    ).toBe(true);
  });

  it('accepts recovery codes with or without the dash', () => {
    expect(recoveryCodeForm.safeParse({ recoveryCode: 'k7m4q-2xd9p' }).success).toBe(true);
    expect(recoveryCodeForm.safeParse({ recoveryCode: 'K7M4Q2XD9P' }).success).toBe(true);
    expect(recoveryCodeForm.safeParse({ recoveryCode: 'nope' }).success).toBe(false);
  });
});

describe('checkout details', () => {
  const base = {
    name: 'Ada Obi',
    phone: '08031234567',
    email: '',
    guests: [],
    ageConfirmed: false,
    minAge: 0,
  };
  const issues = (input: object) =>
    checkoutDetailsForm.safeParse({ ...base, ...input }).error?.issues.map((i) => i.path.join('.')) ?? [];

  it('needs the age confirmation only for an age-limited party', () => {
    expect(issues({})).toEqual([]);
    expect(issues({ minAge: 18 })).toEqual(['ageConfirmed']);
    expect(issues({ minAge: 18, ageConfirmed: true })).toEqual([]);
  });

  it('gives each guest their own WhatsApp number (the same number written differently counts)', () => {
    const guest = (phone: string) => ({ name: 'Friend', phone });
    expect(issues({ guests: [guest('08031234568'), guest('08031234569')] })).toEqual([]);
    expect(issues({ guests: [guest('+234 803 123 4567')] })).toEqual(['guests.0.phone']);
    expect(issues({ guests: [guest('08031234568'), guest('2348031234568')] })).toEqual(['guests.1.phone']);
  });
});

describe('growth forms', () => {
  it('accepts promo and access codes the way the API does', () => {
    expect(codeField.parse(' wetwild10 ')).toBe('WETWILD10');
    expect(codeField.parse('sns-k7m4q2xd9p')).toBe('SNS-K7M4Q2XD9P');
    expect(codeField.safeParse('ab').success).toBe(false);
    expect(codeField.safeParse('BAD CODE').success).toBe(false);
    expect(codeField.safeParse('A'.repeat(41)).success).toBe(false);
  });

  it('reads the waitlist form (email optional)', () => {
    expect(waitlistForm.parse({ name: 'Ada Obi', phone: '0803 123 4567', email: '' })).toEqual({
      name: 'Ada Obi',
      phone: '+2348031234567',
      email: undefined,
    });
    expect(waitlistForm.safeParse({ name: 'A', phone: '123', email: 'nope' }).error?.issues).toHaveLength(3);
  });

  it('keeps leaderboard names to letters, numbers and simple punctuation', () => {
    expect(leaderboardNameField.parse(' Ada O. ')).toBe('Ada O.');
    expect(leaderboardNameField.safeParse("Tolu D'Mello").success).toBe(true);
    expect(leaderboardNameField.safeParse('Ada <b>').success).toBe(false);
    expect(leaderboardNameField.safeParse('https://spam.example').success).toBe(false);
  });
});
