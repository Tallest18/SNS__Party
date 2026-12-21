'use client';

/**
 * Remembers a `?ref=CODE` link for 7 days (last click wins) and reports the visit once per browser
 * session. It reads `location` after the page loads, so event pages stay statically cached (ISR).
 * The code is sent at checkout; the API decides whether it counts (never the price).
 */
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { clickStorageKey, normaliseReferralCode, referralCookie, withoutRefParam } from '@/lib/referral';

export function ReferralTracker({ eventSlug }: { eventSlug: string }) {
  useEffect(() => {
    const code = normaliseReferralCode(new URLSearchParams(window.location.search).get('ref'));
    if (!code) return;
    document.cookie = referralCookie(code, window.location.protocol === 'https:');

    // Tidy the address bar so a guest who copies it doesn't pass on someone else's code.
    const clean = withoutRefParam(window.location.href);
    if (clean) window.history.replaceState(window.history.state, '', clean);

    try {
      const key = clickStorageKey(code, eventSlug);
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Private mode: count the click anyway.
    }
    void api.public.referralClick(code, eventSlug).catch(() => undefined);
  }, [eventSlug]);

  return null;
}
