'use client';

/**
 * Admin session guard + navigation. The real protection is the API (every admin endpoint checks
 * the role); this only decides what to show and sends signed-out visitors to the login page.
 * Promoters only get their own dashboard (/admin/promoter); door staff go to the scanner.
 */
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { isActive, navFor, PROMOTER_HOME, type NavGroup } from '@/lib/admin-nav';
import { api, hasAccessToken, refreshSession } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { StaffUser } from '@/types/api';

const SessionContext = createContext<StaffUser | null>(null);

export function useStaffUser(): StaffUser {
  const user = useContext(SessionContext);
  if (!user) throw new Error('useStaffUser must be used inside <AdminShell>');
  return user;
}

type State =
  { kind: 'loading' } | { kind: 'ready'; user: StaffUser } | { kind: 'forbidden'; user: StaffUser };

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const signedIn = hasAccessToken() || (await refreshSession());
      const me = signedIn ? await api.auth.me().catch(() => null) : null;
      if (cancelled) return;
      if (!me || me.kind !== 'user') {
        router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      // Promoters sign in here too, and only ever see their own dashboard.
      if (me.user.role === 'PROMOTER') {
        if (!pathname.startsWith(PROMOTER_HOME)) {
          router.replace(PROMOTER_HOME);
          return;
        }
        setState({ kind: 'ready', user: me.user });
        return;
      }
      const allowed = me.user.permissions.includes('events:read');
      // Door staff sign in on the same page and belong on the scanner.
      if (!allowed && me.user.permissions.includes('checkin:scan')) {
        router.replace('/scan');
        return;
      }
      setState(allowed ? { kind: 'ready', user: me.user } : { kind: 'forbidden', user: me.user });
    })();
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  async function signOut() {
    await api.auth.logout();
    queryClient.clear();
    router.replace('/admin/login');
  }

  if (state.kind === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        Checking your session…
      </div>
    );
  }

  if (state.kind === 'forbidden') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold text-brand-white">This area is for the SNS host and admins</h1>
        <p>
          You&apos;re signed in as {state.user.name} ({state.user.role.replace('_', ' ').toLowerCase()}).
        </p>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
    );
  }

  const groups = navFor(state.user);
  return (
    <SessionContext.Provider value={state.user}>
      <div className="min-h-dvh print:min-h-0">
        <header className="border-b border-brand-border bg-brand-surface print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <Link href={state.user.role === 'PROMOTER' ? PROMOTER_HOME : '/admin'} aria-label="Admin home">
                <Image src="/brand/sns-wordmark.svg" alt="SNS" width={72} height={36} />
              </Link>
              <Button
                size="sm"
                variant="outline"
                className="lg:hidden"
                aria-expanded={menuOpen}
                aria-controls="admin-menu"
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? 'Close menu' : 'Menu'}
              </Button>
            </div>
            <div className="flex items-center gap-3 text-sm">
              {state.user.permissions.includes('checkin:scan') ? (
                <Link href="/scan" className="font-semibold text-brand-blue hover:text-brand-white">
                  Door scanner
                </Link>
              ) : null}
              <span className="hidden sm:inline">
                {state.user.name} · <span className="text-brand-white">{state.user.role}</span>
              </span>
              <Button variant="ghost" size="sm" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-7xl gap-8 px-4 py-6 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:py-8 print:block print:p-0">
          <nav
            id="admin-menu"
            aria-label="Admin"
            className={cn(
              'mb-6 rounded-2xl border border-brand-border bg-brand-surface p-4 lg:mb-0 lg:block lg:self-start lg:border-0 lg:bg-transparent lg:p-0 print:hidden',
              menuOpen ? 'block' : 'hidden',
            )}
          >
            <Menu groups={groups} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
          </nav>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </SessionContext.Provider>
  );
}

function Menu({
  groups,
  pathname,
  onNavigate,
}: {
  groups: NavGroup[];
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-1">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-3 text-sm text-brand-grey">{group.title}</p>
          <ul className="mt-1 flex flex-col text-sm font-semibold">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center rounded-xl px-3 hover:text-brand-white lg:min-h-9',
                      active ? 'bg-brand-surface-raised text-brand-white' : 'text-brand-grey',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
