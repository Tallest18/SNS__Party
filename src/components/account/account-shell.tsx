'use client';

/**
 * The signed-in attendee area: checks the session, then shows the tabs and the page. The API checks
 * every request itself; this only decides what to show and sends signed-out visitors to sign in.
 */
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api, hasAccessToken, refreshSession } from '@/lib/api';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/account/tickets', label: 'Tickets' },
  { href: '/account/photos', label: 'Photos' },
  { href: '/account/rewards', label: 'Rewards' },
  { href: '/account/privacy', label: 'Messages & privacy' },
];

type Session = 'loading' | 'contact' | 'staff';

export function AccountShell({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session>('loading');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const signedIn = hasAccessToken() || (await refreshSession());
      const me = signedIn ? await api.auth.me().catch(() => null) : null;
      if (cancelled) return;
      if (!me) {
        router.replace(`/account/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setSession(me.kind === 'contact' ? 'contact' : 'staff');
    })();
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  async function signOut() {
    await api.auth.logout();
    // Phones get shared: nothing of this person stays behind for the next one.
    queryClient.clear();
    router.replace('/account/login');
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-12">
      {session === 'loading' ? (
        <Card role="status" className="text-center">
          Checking your session…
        </Card>
      ) : session === 'staff' ? (
        <Card className="flex flex-col gap-4">
          <p>You&apos;re signed in with a staff account. Sign out to open your own tickets.</p>
          <Button variant="outline" onClick={() => void signOut()} className="self-start">
            Sign out
          </Button>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-5xl text-brand-white">{title}</h1>
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
          <nav aria-label="My account">
            <ul className="flex flex-wrap gap-2 text-sm font-semibold">
              {TABS.map((tab) => (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    aria-current={pathname === tab.href ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-11 items-center rounded-full border px-4',
                      pathname === tab.href
                        ? 'border-brand-blue bg-brand-blue text-brand-black'
                        : 'border-brand-border text-brand-white hover:border-brand-blue',
                    )}
                  >
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {children}
        </>
      )}
    </div>
  );
}
