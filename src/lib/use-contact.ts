'use client';

/**
 * The signed-in guest on public pages (gallery, checkout), or null. Nobody has to sign in there, so
 * visitors who never did cause no request at all. Staff sessions count as "not signed in".
 */
import { useQuery } from '@tanstack/react-query';
import { api, hasAccessToken, mayHaveSession, refreshSession } from '@/lib/api';
import type { ContactProfile } from '@/types/api';

export const CONTACT_KEY = ['signed-in-contact'];

async function currentContact(): Promise<ContactProfile | null> {
  if (!mayHaveSession()) return null;
  const signedIn = hasAccessToken() || (await refreshSession());
  const me = signedIn ? await api.auth.me().catch(() => null) : null;
  return me?.kind === 'contact' ? me.contact : null;
}

export function useContact() {
  return useQuery({ queryKey: CONTACT_KEY, queryFn: currentContact, staleTime: 5 * 60_000, retry: false });
}

/** Sign in and come back to this page. */
export function signInLink(path: string): string {
  return `/account/login?next=${encodeURIComponent(path)}`;
}
