/**
 * Form schemas (Zod), used with React Hook Form. They mirror the backend's rules so users get
 * instant feedback; the backend's schemas remain the source of truth and re-validate everything.
 */
import { z } from 'zod';
import { normalizePhone } from './phone';

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: 'Enter a valid email address' }));

/** Any format a guest might type → E.164. */
export const phoneField = z
  .string()
  .max(32)
  .refine((value) => normalizePhone(value) !== null, 'Enter a valid WhatsApp number, e.g. 0803 123 4567')
  .transform((value) => normalizePhone(value) as string);

export const sixDigitCodeField = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

export const newPasswordField = z
  .string()
  .min(12, 'Use at least 12 characters')
  .max(128, 'Use at most 128 characters')
  .refine((value) => new Set(value).size >= 5, 'Password is too repetitive');

// ── Staff ──
export const staffLoginForm = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password').max(128),
});
export type StaffLoginForm = z.infer<typeof staffLoginForm>;

export const twoFactorForm = z.object({ code: sixDigitCodeField });

export const recoveryCodeForm = z.object({
  recoveryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{5}-?[A-Z2-9]{5}$/, 'Recovery codes look like K7M4Q-2XD9P'),
});

export const acceptInviteForm = z
  .object({ password: newPasswordField, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

// ── Attendees ──
export const otpRequestForm = z.discriminatedUnion('channel', [
  z.object({ channel: z.enum(['WHATSAPP', 'SMS']), phone: phoneField }),
  z.object({ channel: z.literal('EMAIL'), email: emailField }),
]);

export const otpVerifyForm = z.object({ code: sixDigitCodeField });

// ── Checkout & tickets ──
export const personNameField = z
  .string()
  .trim()
  .min(2, 'Enter a name (at least 2 letters)')
  .max(80, 'Use at most 80 characters');

const optionalEmailField = z.union([z.literal(''), emailField]).transform((v) => (v === '' ? undefined : v));

export const guestField = z.object({ name: personNameField, phone: phoneField });

export const checkoutDetailsForm = z
  .object({
    name: personNameField,
    phone: phoneField,
    email: optionalEmailField,
    guests: z.array(guestField).max(49),
    ageConfirmed: z.boolean(),
    minAge: z.number().int().min(0),
  })
  .superRefine((value, ctx) => {
    if (value.minAge > 0 && !value.ageConfirmed) {
      ctx.addIssue({
        code: 'custom',
        path: ['ageConfirmed'],
        message: `Please confirm you are ${value.minAge} or older`,
      });
    }
    const phones = [value.phone, ...value.guests.map((g) => g.phone)];
    value.guests.forEach((guest, index) => {
      if (phones.indexOf(guest.phone) !== index + 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['guests', index, 'phone'],
          message: 'Each guest needs their own WhatsApp number',
        });
      }
    });
  });
export type CheckoutDetailsForm = z.input<typeof checkoutDetailsForm>;

export const transferForm = guestField;

// ── Growth (Phase 5) ──

/** Promo and access codes as the API accepts them: letters, numbers, dashes, underscores. */
export const codeField = z
  .string()
  .trim()
  .min(3, 'Codes have at least 3 characters')
  .max(40, 'That code is too long')
  .regex(/^[A-Za-z0-9_-]+$/, 'Codes only contain letters, numbers and dashes')
  .transform((v) => v.toUpperCase());

/** "Get first access on WhatsApp": the box must be ticked by the person. */
export const subscribeForm = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  phone: phoneField,
  consent: z.literal(true, { error: 'Tick the box to get SNS news on WhatsApp' }),
});

/** "Notify me" (waitlist). The waitlist message itself was asked for; news is a separate opt-in. */
export const waitlistForm = z.object({
  name: personNameField,
  phone: phoneField,
  email: optionalEmailField,
});
export type WaitlistFormValues = z.input<typeof waitlistForm>;

/** The name shown on the public leaderboard (the guest chooses it). */
export const leaderboardNameField = z
  .string()
  .trim()
  .min(2, 'At least 2 characters')
  .max(24, 'At most 24 characters')
  .regex(/^[\p{L}\p{N} .'-]+$/u, 'Letters, numbers, spaces, dots, dashes or apostrophes');

// ── Partners & bookings (Phase 7) ──

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .transform((v) => (v === '' ? undefined : v));

const optionalPhoneField = z.union([z.literal(''), phoneField]).transform((v) => (v === '' ? undefined : v));

export const enquiryForm = z
  .object({
    kind: z.enum(['BRAND_PARTNERSHIP', 'SPONSORSHIP', 'PRIVATE_EVENT', 'OTHER']),
    name: personNameField,
    company: optionalText(120),
    phone: optionalPhoneField,
    email: optionalEmailField,
    preferredDate: z
      .union([z.literal(''), z.iso.date('Choose a date')])
      .transform((v) => (v === '' ? undefined : v)),
    budget: optionalText(60),
    message: z.string().trim().min(10, 'Tell us a little more').max(2000, 'Keep it under 2,000 characters'),
  })
  .refine((v) => v.phone || v.email, {
    path: ['phone'],
    message: 'Leave a WhatsApp number or an email so we can answer',
  });
export type EnquiryFormValues = z.input<typeof enquiryForm>;

// ── Staff accounts ──
export const staffInviteForm = z.object({
  name: personNameField,
  email: emailField,
  role: z.enum(['ADMIN', 'DOOR_STAFF', 'PROMOTER']),
  phone: optionalPhoneField,
});
export type StaffInviteFormValues = z.input<typeof staffInviteForm>;
