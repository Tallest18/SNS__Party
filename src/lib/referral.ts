/**
 * Referral links (spec §4.3, Section 3A.1): `/e/<slug>?ref=CODE`.
 *
 * - The link carries only a short code. The API looks it up at checkout; it can never change a
 *   price, a party or payment details.
 * - The code is kept in a first-party cookie for 7 days, and the last link clicked wins.
 * - The cookie is readable by our own pages only (SameSite=Lax, our domain). It holds nothing
 *   secret: at worst, someone else's code would be credited, and the host reviews every reward.
 *
 * Pure helpers (unit-tested in referral.test.ts); the browser side is components/site/referral-tracker.tsx.
 */

export const REFERRAL_COOKIE = 'sns_ref';
export const REFERRAL_COOKIE_DAYS = 7;

const CODE_PATTERN = /^[A-Za-z0-9]{4,16}$/;

/** A `?ref=` value as the API expects it (upper-case), or null if it isn't a possible code. */
export function normaliseReferralCode(value: string | null | undefined): string | null {
  const code = value?.trim() ?? '';
  return CODE_PATTERN.test(code) ? code.toUpperCase() : null;
}

/** The Set-Cookie string for `document.cookie`. */
export function referralCookie(code: string, secure: boolean): string {
  return [
    `${REFERRAL_COOKIE}=${code}`,
    `Max-Age=${REFERRAL_COOKIE_DAYS * 86_400}`,
    'Path=/',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

/** The code from `document.cookie`, if there is a valid one. */
export function readReferralCode(cookies: string): string | undefined {
  for (const part of cookies.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === REFERRAL_COOKIE) return normaliseReferralCode(rest.join('=')) ?? undefined;
  }
  return undefined;
}

/**
 * The page URL without `ref`, so a buyer who copies the address bar doesn't pass on someone
 * else's code. null when there's no `ref` to remove.
 */
export function withoutRefParam(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has('ref')) return null;
  url.searchParams.delete('ref');
  return `${url.pathname}${url.search}${url.hash}`;
}

/** sessionStorage key so one visit counts one click, however often the page is reloaded. */
export function clickStorageKey(code: string, eventSlug: string): string {
  return `sns-ref-click:${code}:${eventSlug}`;
}

// ── My tickets → Invite friends ──

interface ReferralProgress {
  friendsPaid: number;
  friendsCheckedIn: number;
  reward: { friendsNeeded: number; label: string } | null;
  rewardStatus: 'PENDING_REVIEW' | 'APPROVED' | 'PAID' | 'REJECTED' | null;
}

const friends = (n: number) => `${n} friend${n === 1 ? '' : 's'}`;

/**
 * What a guest sees under each party: how many friends bought through their link, how many were
 * scanned in (only those count, so a second number of your own doesn't earn anything), and the reward.
 */
export function referralProgressText(progress: ReferralProgress): string {
  const { friendsPaid, friendsCheckedIn, reward, rewardStatus } = progress;
  const waitingAtDoor = Math.max(0, friendsPaid - friendsCheckedIn);
  if (!reward) {
    return friendsPaid === 0
      ? 'Nobody has bought through your link yet.'
      : `${friends(friendsPaid)} bought through your link.`;
  }
  if (rewardStatus === 'PAID') return `You got ${reward.label}. Thank you for bringing the squad!`;
  if (rewardStatus === 'APPROVED')
    return `You've earned ${reward.label}! The SNS team will sort it out with you.`;
  if (rewardStatus === 'PENDING_REVIEW')
    return `You've earned ${reward.label}. The SNS team is checking it now.`;
  const left = Math.max(0, reward.friendsNeeded - friendsCheckedIn);
  const base =
    friendsPaid === 0
      ? `Bring ${friends(reward.friendsNeeded)} for ${reward.label}.`
      : `${friendsCheckedIn} of ${reward.friendsNeeded} friends at the party so far: ${left} more for ${reward.label}.`;
  return waitingAtDoor > 0
    ? `${base} ${friends(waitingAtDoor)} bought and will count once they're scanned in at the door.`
    : base;
}
