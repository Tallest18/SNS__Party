'use client';

/**
 * The door screen for one party: Scan / Search / Counts.
 *
 * Online, every scan is decided by the API (one atomic update, so two phones can never both let the
 * same ticket in). With no signal, the phone decides from the downloaded list (offline.ts), remembers
 * who it let in, and sends those scans as soon as it is back online. Offline scans that another
 * phone had also let in come back as conflicts, and the host is alerted.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { ApiError, api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { signal } from '@/lib/scanner/feedback';
import {
  canAdmitOffline,
  checkOffline,
  describeOffline,
  describeOnline,
  notATicket,
  type ScanDisplay,
  type StoredManifest,
} from '@/lib/scanner/offline';
import { createRepeatFilter } from '@/lib/scanner/qr-reader';
import { scannerStore } from '@/lib/scanner/store';
import { syncQueue, type SyncReport } from '@/lib/scanner/sync';
import { looksLikeTicketToken } from '@/lib/scanner/token';
import { cn, formatLagosTime } from '@/lib/utils';
import { CameraPanel } from './camera-panel';
import { CountsPanel } from './counts-panel';
import { ResultOverlay } from './result-overlay';
import { SearchPanel } from './search-panel';

type Tab = 'scan' | 'search' | 'counts';
type Notice = { tone: 'info' | 'success' | 'warning' | 'danger'; text: string };

const TABS: { id: Tab; label: string }[] = [
  { id: 'scan', label: 'Scan' },
  { id: 'search', label: 'Search' },
  { id: 'counts', label: 'Counts' },
];

/** How often to retry sending offline scans / check the connection. */
const RETRY_EVERY_MS = 20_000;

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function DoorScanner({
  eventId,
  eventTitle,
  deviceLabel,
  signedIn,
  onChangeEvent,
  onSignOut,
  onDeviceLost,
}: {
  eventId: string;
  eventTitle: string;
  deviceLabel: string | null;
  /** false = no signal when the app opened: offline list only. */
  signedIn: boolean;
  onChangeEvent?: () => void;
  onSignOut: () => void;
  onDeviceLost: () => void;
}) {
  const store = scannerStore();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('scan');
  const [online, setOnline] = useState(signedIn);
  const [manifest, setManifest] = useState<StoredManifest | null>(null);
  const [listState, setListState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [queueCount, setQueueCount] = useState(0);
  const [overlay, setOverlay] = useState<ScanDisplay | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [allowRepeat] = useState(() => createRepeatFilter());
  const busy = useRef(false);

  async function refreshQueueCount() {
    setQueueCount((await store.queued(eventId)).length);
  }

  function apiProblem(error: ApiError) {
    if (error.code === 'DEVICE_NOT_REGISTERED') {
      onDeviceLost();
      return;
    }
    if (error.status === 403) {
      setNotice({
        tone: 'danger',
        text: "You're not on the door team for this party. Ask the host to add you.",
      });
      return;
    }
    setNotice({ tone: 'danger', text: errorMessage(error) });
  }

  async function sync(): Promise<SyncReport | null> {
    if (!signedIn) return null;
    const report = await syncQueue(store, api.scan.sync);
    await refreshQueueCount();
    if (report.pending > 0) setOnline(false);
    else if (report.sent > 0) setOnline(true);
    if (report.conflicts.length > 0) {
      const who = report.conflicts.map((c) => `${c.name} (${c.code})`).join(', ');
      setNotice({
        tone: 'danger',
        text: `${plural(report.conflicts.length, 'ticket')} let in offline had ALSO been let in on another door phone: ${who}. The host has been alerted.`,
      });
    } else if (report.dropped > 0) {
      setNotice({
        tone: 'warning',
        text: `${plural(report.dropped, 'offline check-in')} could not be sent because scanning has closed.`,
      });
    } else if (report.sent > 0) {
      setNotice({ tone: 'success', text: `${plural(report.sent, 'offline check-in')} sent.` });
    }
    return report;
  }

  async function downloadList() {
    if (!signedIn) return;
    setListState('loading');
    try {
      // The list's salt changes on every download, so send what this phone let in first.
      const report = await sync();
      if (report && report.pending > 0) throw new TypeError('offline scans not sent yet');
      const fresh = await api.scan.manifest(eventId);
      setManifest(await store.saveManifest(fresh));
      setOnline(true);
      setListState('idle');
    } catch (error) {
      setListState('error');
      if (error instanceof ApiError && error.status < 500) apiProblem(error);
      else setOnline(false);
    }
  }

  const refreshList = useEffectEvent(() => void downloadList());

  // Show the saved list straight away, then fetch a fresh one.
  useEffect(() => {
    let cancelled = false;
    const saved = scannerStore();
    Promise.all([saved.getManifest(eventId), saved.queued(eventId)]).then(
      ([stored, queued]) => {
        if (cancelled) return;
        setManifest(stored);
        setQueueCount(queued.length);
        refreshList();
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const retry = useEffectEvent(async () => {
    if (!signedIn) return;
    if (queueCount > 0) {
      await sync();
      return;
    }
    if (!online) {
      const reachable = await api.health().then(
        () => true,
        () => false,
      );
      if (reachable) {
        setOnline(true);
        await downloadList();
      }
    }
  });

  useEffect(() => {
    const timer = setInterval(() => void retry(), RETRY_EVERY_MS);
    const wentOnline = () => void retry();
    const wentOffline = () => setOnline(false);
    window.addEventListener('online', wentOnline);
    window.addEventListener('offline', wentOffline);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', wentOnline);
      window.removeEventListener('offline', wentOffline);
    };
  }, []);

  function show(display: ScanDisplay | null) {
    if (!display) return;
    signal(display.tone);
    setOverlay(display);
  }

  async function decideOffline(token: string): Promise<ScanDisplay | null> {
    const stored = await store.getManifest(eventId);
    if (!stored) {
      setNotice({
        tone: 'danger',
        text: 'No signal and no offline list on this phone. Find signal or Wi-Fi, then update the offline list.',
      });
      return null;
    }
    if (!canAdmitOffline(stored)) {
      setNotice({ tone: 'danger', text: 'Scanning has closed for this party.' });
      return null;
    }
    const outcome = await checkOffline(stored, token);
    if (outcome.result === 'VALID') {
      await store.recordOfflineAdmission(eventId, outcome.hash, {
        clientScanId: crypto.randomUUID(),
        token,
        scannedAt: new Date().toISOString(),
      });
      setManifest(await store.getManifest(eventId));
      await refreshQueueCount();
    }
    return describeOffline(outcome);
  }

  async function decide(token: string): Promise<ScanDisplay | null> {
    if (!looksLikeTicketToken(token)) return notATicket();
    if (signedIn && online) {
      // Tickets this phone let in offline must reach the API before it answers for them.
      let unsent = queueCount > 0;
      if (unsent) unsent = ((await sync())?.pending ?? 1) > 0;
      if (!unsent) {
        try {
          const outcome = await api.scan.checkIn(eventId, { token });
          setOnline(true);
          void queryClient.invalidateQueries({ queryKey: ['scan-stats', eventId] });
          return describeOnline(outcome);
        } catch (error) {
          if (error instanceof ApiError && error.status < 500) {
            apiProblem(error);
            return null;
          }
          setOnline(false);
        }
      }
    }
    return decideOffline(token);
  }

  async function handleCode(token: string) {
    const fresh = allowRepeat(token);
    if (busy.current || overlay || !fresh) return;
    busy.current = true;
    setNotice(null);
    try {
      show(await decide(token));
    } finally {
      busy.current = false;
    }
  }

  async function checkInById(ticketId: string) {
    setNotice(null);
    try {
      const outcome = await api.scan.checkIn(eventId, { ticketId });
      void queryClient.invalidateQueries({ queryKey: ['scan-stats', eventId] });
      show(describeOnline(outcome));
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) apiProblem(error);
      else setNotice({ tone: 'danger', text: errorMessage(error) });
    }
  }

  const listText = manifest
    ? `Offline list: ${plural(manifest.tickets.length, 'ticket')}, saved ${formatLagosTime(manifest.generatedAt)}`
    : 'No offline list on this phone yet.';

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 pt-4 pb-10">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide uppercase">
              SNS door{deviceLabel ? ` · ${deviceLabel}` : ''}
            </p>
            <h1 className="truncate text-xl font-bold text-brand-white">{eventTitle}</h1>
          </div>
          <p
            role="status"
            data-testid="connection-status"
            className={cn(
              'shrink-0 rounded-full px-3 py-1 text-xs font-bold',
              online ? 'bg-brand-success/15 text-brand-success' : 'bg-brand-warning/15 text-brand-warning',
            )}
          >
            {online ? 'Online' : 'OFFLINE'}
            {queueCount > 0 ? ` · ${queueCount} to sync` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>{listState === 'loading' ? 'Updating offline list…' : listText}</span>
          <div className="flex gap-2">
            {signedIn ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={downloadList}
                disabled={listState === 'loading' || !online}
              >
                Update list
              </Button>
            ) : null}
            {onChangeEvent ? (
              <Button variant="ghost" size="sm" onClick={onChangeEvent}>
                Change party
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={onSignOut}>
              Sign out
            </Button>
          </div>
        </div>
        {!signedIn ? (
          <Alert tone="warning">
            No signal: scanning with the offline list. Check-ins will be sent once you are back online and
            signed in.
          </Alert>
        ) : null}
        {listState === 'error' && signedIn ? (
          <Alert tone="warning">
            The offline list could not be updated. The last saved list is still used.
          </Alert>
        ) : null}
        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      </header>

      <div
        role="tablist"
        aria-label="Scanner"
        className="grid grid-cols-3 gap-1 rounded-full bg-brand-surface p-1"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'h-11 rounded-full text-sm font-bold',
              tab === t.id ? 'bg-brand-pink-deep text-brand-white' : 'text-brand-grey',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label}>
        {tab === 'scan' ? <CameraPanel onCode={handleCode} paused={overlay !== null} /> : null}
        {tab === 'search' ? (
          <SearchPanel eventId={eventId} online={online && signedIn} onCheckIn={checkInById} />
        ) : null}
        {tab === 'counts' ? <CountsPanel eventId={eventId} online={online && signedIn} /> : null}
      </section>

      {overlay ? <ResultOverlay display={overlay} onDismiss={() => setOverlay(null)} /> : null}
    </div>
  );
}
