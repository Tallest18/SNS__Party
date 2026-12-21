'use client';

/**
 * Remembers where this visit came from (see lib/visit.ts), reports broadcast clicks, and counts the
 * page view for the host's funnel. It runs in the browser after the page loads, so pages stay
 * cached, and it never blocks or redirects anyone.
 */
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { readUtm } from '@/lib/checkout';
import { readReferralCode } from '@/lib/referral';
import {
  broadcastClickId,
  currentUtm,
  currentVisit,
  isTrackedPath,
  rememberUtm,
  trackingAllowed,
  withoutClickId,
} from '@/lib/visit';

/** Counts this page for the dashboard (a random id per tab; nothing personal). */
export function countPage(type: 'PAGE_VIEW' | 'SHARE_CLICKED', path = window.location.pathname): void {
  if (!isTrackedPath(path) || !trackingAllowed(navigator as Navigator & { globalPrivacyControl?: boolean })) {
    return;
  }
  const visit = currentVisit(window.sessionStorage, document.referrer, window.location.hostname);
  if (!visit) return;
  const utm = currentUtm(window.sessionStorage, window.location.search);
  const referralCode = readReferralCode(document.cookie);
  api.public.track({
    type,
    path,
    visitId: visit.id,
    ...(visit.referrerHost ? { referrerHost: visit.referrerHost } : {}),
    ...(utm ? { utm } : {}),
    ...(referralCode ? { referralCode } : {}),
  });
}

export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const { search, href } = window.location;
    rememberUtm(window.sessionStorage, readUtm(new URLSearchParams(search)));

    const clickId = broadcastClickId(search);
    if (!clickId) {
      countPage('PAGE_VIEW', pathname);
      return;
    }
    window.history.replaceState(window.history.state, '', withoutClickId(href));
    api.public
      .broadcastClick(clickId)
      .then((utm) => rememberUtm(window.sessionStorage, utm))
      .catch(() => undefined)
      // Count the view once the broadcast's campaign is known, so it is credited to it.
      .finally(() => countPage('PAGE_VIEW', pathname));
  }, [pathname]);

  return null;
}
