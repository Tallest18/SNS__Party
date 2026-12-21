/**
 * Phone helpers for forms. Same rules as backend/src/lib/phone.ts (the backend re-validates
 * everything; this is for instant feedback). Accepts 0803..., +234..., 234..., (0) trunk prefix,
 * and international numbers with "+".
 */
import { parsePhoneNumberFromString } from 'libphonenumber-js/mobile';

export function normalizePhone(input: string | null | undefined): string | null {
  if (typeof input !== 'string') return null;
  let text = input.trim();
  if (text.length === 0 || text.length > 32) return null;
  text = text.replace(/\(\s*0\s*\)/g, '');
  const hasPlus = text.startsWith('+');
  let digits = text.replace(/\D/g, '');
  if (digits.length === 0) return null;

  let international = hasPlus;
  if (!international && digits.startsWith('00')) {
    digits = digits.slice(2);
    international = true;
  }
  if (!international && digits.startsWith('234') && digits.length === 13) international = true;

  const parsed = parsePhoneNumberFromString(international ? `+${digits}` : digits, 'NG');
  return parsed?.isValid() ? parsed.number : null;
}

/** "+2348034524521" → "+234 803 *** 4521" (staff views). */
export function maskPhone(e164: string | null | undefined): string {
  if (!e164) return '***';
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return '***';
  const national = parsed.nationalNumber;
  return national.length < 7
    ? `+${parsed.countryCallingCode} ***`
    : `+${parsed.countryCallingCode} ${national.slice(0, 3)} *** ${national.slice(-4)}`;
}

/** wa.me deep link with a pre-filled message (floating "Chat on WhatsApp" button). */
export function whatsappLink(e164: string, message?: string): string {
  const digits = e164.replace(/\D/g, '');
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

/** "+2349030669440" → "+234 903 066 9440" (shown on the site so guests can check the number). */
export function formatPhoneInternational(e164: string | null | undefined): string {
  if (!e164) return '';
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}
