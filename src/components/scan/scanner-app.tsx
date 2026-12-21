'use client';

/**
 * /scan: the door scanner PWA for door staff (and the host).
 *   1. session: signed in with the `checkin:scan` permission (the API checks it on every call);
 *      with no signal at all, it opens straight into offline mode with the saved list;
 *   2. this phone registered as a named door scanner ("Door 1"), once;
 *   3. pick the party (door staff only see parties they're assigned to);
 *   4. scan.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, api, hasAccessToken, refreshSession } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { canAdmitOffline } from '@/lib/scanner/offline';
import { scannerStore } from '@/lib/scanner/store';
import { formatLagosDateTime, formatLagosTime } from '@/lib/utils';
import type { ScannableEvent, StaffUser } from '@/types/api';
import { DoorScanner } from './door-scanner';

const LAST_EVENT_KEY = 'sns-scan-event';
const LOGIN = '/admin/login?next=%2Fscan';

type Boot =
  | { kind: 'loading' }
  | { kind: 'signed-in'; user: StaffUser }
  | { kind: 'forbidden'; user: StaffUser }
  | { kind: 'offline'; eventId: string; eventTitle: string }
  | { kind: 'no-connection' };

function rememberedEvent(): string | null {
  try {
    return localStorage.getItem(LAST_EVENT_KEY);
  } catch {
    return null;
  }
}

function rememberEvent(eventId: string | null) {
  try {
    if (eventId) localStorage.setItem(LAST_EVENT_KEY, eventId);
    else localStorage.removeItem(LAST_EVENT_KEY);
  } catch {
    // Private mode: the party just isn't remembered.
  }
}

export function ScannerApp() {
  const router = useRouter();
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // Offline support: cache the scanner page and its scripts (never API answers). Production only.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/scan-sw.js', { scope: '/scan' }).catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const store = scannerStore();
      await store.purgeExpired().catch(() => undefined);
      const signedIn = hasAccessToken() || (await refreshSession());
      const me = signedIn ? await api.auth.me().catch(() => null) : null;
      if (cancelled) return;
      if (me?.kind === 'user') {
        const allowed = me.user.permissions.includes('checkin:scan');
        setBoot(allowed ? { kind: 'signed-in', user: me.user } : { kind: 'forbidden', user: me.user });
        return;
      }
      // Signed out, or no signal? Only an unreachable API means "no signal".
      const reachable = await api.health().then(
        () => true,
        (error: unknown) => error instanceof ApiError,
      );
      if (cancelled) return;
      if (reachable) {
        router.replace(LOGIN);
        return;
      }
      const eventId = rememberedEvent();
      const manifest = eventId ? await store.getManifest(eventId).catch(() => null) : null;
      if (cancelled) return;
      setBoot(
        manifest && canAdmitOffline(manifest)
          ? { kind: 'offline', eventId: manifest.eventId, eventTitle: manifest.eventTitle }
          : { kind: 'no-connection' },
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [router, attempt]);

  async function signOut() {
    const store = scannerStore();
    const unsent = (await store.queued().catch(() => [])).length;
    if (
      unsent > 0 &&
      !window.confirm(
        `${unsent} offline check-in(s) have not been sent yet. If you sign out now they will be lost. Sign out anyway?`,
      )
    ) {
      return;
    }
    // Nothing about guests stays on the phone after sign-out.
    await store.clear().catch(() => undefined);
    rememberEvent(null);
    await api.auth.logout();
    router.replace(LOGIN);
  }

  if (boot.kind === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        Opening the scanner…
      </div>
    );
  }

  if (boot.kind === 'no-connection') {
    return (
      <Centered title="No connection">
        <p>The scanner needs signal the first time, to sign in and download the party&apos;s ticket list.</p>
        <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
      </Centered>
    );
  }

  if (boot.kind === 'forbidden') {
    return (
      <Centered title="Scanner not available">
        <p>You&apos;re signed in as {boot.user.name}. Only door staff and the SNS host can scan tickets.</p>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </Centered>
    );
  }

  if (boot.kind === 'offline') {
    return (
      <DoorScanner
        eventId={boot.eventId}
        eventTitle={boot.eventTitle}
        deviceLabel={null}
        signedIn={false}
        onSignOut={signOut}
        onDeviceLost={() => setAttempt((n) => n + 1)}
      />
    );
  }

  return <SignedInScanner user={boot.user} onSignOut={signOut} />;
}

function Centered({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/brand/sns-wordmark.svg" alt="SNS" width={96} height={48} priority />
        <h1 className="text-2xl font-bold text-brand-white">{title}</h1>
      </div>
      <Card className="flex flex-col gap-4 text-center">{children}</Card>
    </main>
  );
}

function SignedInScanner({ user, onSignOut }: { user: StaffUser; onSignOut: () => void }) {
  const queryClient = useQueryClient();
  const device = useQuery({ queryKey: ['scan-device'], queryFn: api.scan.device, staleTime: Infinity });
  const events = useQuery({
    queryKey: ['scan-events'],
    queryFn: api.scan.events,
    enabled: device.data?.registered === true,
  });
  const [chosen, setChosen] = useState<string | null>(rememberedEvent);

  if (device.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        Checking this phone…
      </div>
    );
  }
  if (device.isError) {
    return (
      <Centered title="Could not reach SNS">
        <p>{errorMessage(device.error)}</p>
        <Button onClick={() => device.refetch()}>Try again</Button>
      </Centered>
    );
  }
  if (!device.data.registered) {
    return (
      <RegisterDevice
        canRegister={device.data.canRegister}
        onRegistered={() => queryClient.invalidateQueries({ queryKey: ['scan-device'] })}
        onSignOut={onSignOut}
      />
    );
  }

  const list = events.data ?? [];
  const open = list.filter((e) => e.scanningOpen);
  const selected =
    list.find((e) => e.id === chosen) ?? (open.length === 1 && list.length === 1 ? open[0] : undefined);

  if (selected?.scanningOpen) {
    return (
      <DoorScanner
        key={selected.id}
        eventId={selected.id}
        eventTitle={selected.title}
        deviceLabel={device.data.label}
        signedIn
        onChangeEvent={
          list.length > 1
            ? () => {
                rememberEvent(null);
                setChosen(null);
              }
            : undefined
        }
        onSignOut={onSignOut}
        onDeviceLost={() => queryClient.invalidateQueries({ queryKey: ['scan-device'] })}
      />
    );
  }

  return (
    <Centered title="Which party?">
      <p>
        Signed in as {user.name}
        {device.data.label ? ` on ${device.data.label}` : ''}.
      </p>
      {events.isPending ? <p role="status">Loading parties…</p> : null}
      {events.isError ? <Alert tone="danger">{errorMessage(events.error)}</Alert> : null}
      {events.data && list.length === 0 ? (
        <Alert tone="info">
          No parties to scan right now.{' '}
          {user.role === 'DOOR_STAFF' ? 'Ask the host to add you to the door team.' : ''}
        </Alert>
      ) : null}
      <ul className="flex flex-col gap-3 text-left">
        {list.map((event) => (
          <li key={event.id}>
            <EventChoice
              event={event}
              onChoose={() => {
                rememberEvent(event.id);
                setChosen(event.id);
              }}
            />
          </li>
        ))}
      </ul>
      <Button variant="ghost" onClick={onSignOut}>
        Sign out
      </Button>
    </Centered>
  );
}

function EventChoice({ event, onChoose }: { event: ScannableEvent; onChoose: () => void }) {
  return (
    <button
      type="button"
      onClick={onChoose}
      disabled={!event.scanningOpen}
      className="flex w-full flex-col gap-1 rounded-xl border border-brand-border bg-brand-surface-raised p-4 text-left hover:border-brand-pink disabled:opacity-60"
    >
      <span className="text-lg font-bold text-brand-white">{event.title}</span>
      <span className="text-sm">{formatLagosDateTime(event.startsAt)}</span>
      <span className="text-xs">
        {event.scanningOpen
          ? 'Scanning open'
          : `Scanning opens ${formatLagosDateTime(event.scanningOpensAt)} (${formatLagosTime(event.scanningOpensAt)})`}
      </span>
    </button>
  );
}

function RegisterDevice({
  canRegister,
  onRegistered,
  onSignOut,
}: {
  canRegister: boolean;
  onRegistered: () => void;
  onSignOut: () => void;
}) {
  const [label, setLabel] = useState('Door 1');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function register(e: React.FormEvent) {
    e.preventDefault();
    const value = label.trim();
    // Same rule as the API (scan.schema.ts).
    if (value.length > 40 || !/^[\p{L}\p{N} .,'()#&-]+$/u.test(value)) {
      setError('Use letters, numbers and spaces (up to 40), e.g. "Door 1" or "VIP gate".');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.scan.registerDevice(value);
      onRegistered();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (!canRegister) {
    return (
      <Centered title="Sign in again on this phone">
        <p>To use this phone as a door scanner, sign out and sign in again on it, then register it.</p>
        <Button onClick={onSignOut}>Sign out</Button>
      </Centered>
    );
  }

  return (
    <Centered title="Register this phone">
      <p>Give this phone a name so the team can see which door let each guest in. You only do this once.</p>
      <form onSubmit={register} className="flex flex-col gap-4 text-left">
        <Field label="Door name" error={error ?? undefined}>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} autoComplete="off" />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy ? 'Registering…' : 'Register phone'}
        </Button>
      </form>
    </Centered>
  );
}
