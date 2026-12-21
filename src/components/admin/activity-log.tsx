'use client';

/**
 * Activity log (Section 4.9) and security events. Read-only: nobody can change or delete entries
 * (the API has no way to). Shows who did what and when, in plain words; IP addresses and browser
 * details stay in the "details" fold.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Tabs } from '@/components/admin/tabs';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { ACTIVITY_AREAS, describeAction, ROLE_NAMES } from '@/lib/analytics';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime } from '@/lib/utils';
import type { AuditEntry, SecurityEventEntry } from '@/types/api';

export function ActivityLog() {
  const [tab, setTab] = useState<'activity' | 'security'>('activity');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Activity</h1>
        <p className="text-sm">Everything staff changed, newest first. Entries can’t be edited or deleted.</p>
      </div>
      <Tabs
        label="Activity views"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'activity', label: 'Activity' },
          { id: 'security', label: 'Security events' },
        ]}
      >
        {tab === 'activity' ? <AuditList /> : <SecurityList />}
      </Tabs>
    </div>
  );
}

function AuditList() {
  const [area, setArea] = useState('');
  const query = useInfiniteQuery({
    queryKey: ['admin', 'activity', area],
    queryFn: ({ pageParam }) =>
      api.admin.activity.list({ actionPrefix: area || undefined, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const entries = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <Field label="Show" className="max-w-xs">
        <Select value={area} onChange={(e) => setArea(e.target.value)}>
          {ACTIVITY_AREAS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </Select>
      </Field>
      {query.isPending ? <p role="status">Loading…</p> : null}
      {query.isError ? <Alert tone="danger">{errorMessage(query.error)}</Alert> : null}
      {query.isSuccess && entries.length === 0 ? <p>Nothing here yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => (
          <li key={entry.id}>
            <AuditRow entry={entry} />
          </li>
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          variant="outline"
          className="self-start"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Loading…' : 'Show older'}
        </Button>
      ) : null}
    </div>
  );
}

function who(entry: AuditEntry): string {
  if (entry.actor) return `${entry.actor.name} (${ROLE_NAMES[entry.actor.role]})`;
  if (entry.actorType === 'CONTACT') return 'A guest';
  if (entry.actorType === 'SYSTEM') return 'The system';
  return 'A removed staff account';
}

function AuditRow({ entry }: { entry: AuditEntry }) {
  const hasDetails = entry.before != null || entry.after != null || entry.ip || entry.userAgent;
  return (
    <Card className="flex flex-col gap-1 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold text-brand-white">{describeAction(entry.action)}</p>
        <time dateTime={entry.createdAt} className="text-xs">
          {formatLagosDateTime(entry.createdAt)}
        </time>
      </div>
      <p className="text-sm">
        {who(entry)}
        {entry.reason ? <> · “{entry.reason}”</> : null}
      </p>
      {hasDetails ? (
        <details className="text-xs">
          <summary className="cursor-pointer text-brand-blue hover:text-brand-white">Details</summary>
          <dl className="mt-2 grid gap-1 [&_dd]:break-all [&_dd]:font-mono [&_dt]:font-semibold">
            <dt>Action</dt>
            <dd>{entry.action}</dd>
            {entry.entityType ? (
              <>
                <dt>Item</dt>
                <dd>
                  {entry.entityType} {entry.entityId ?? ''}
                </dd>
              </>
            ) : null}
            {entry.before != null ? (
              <>
                <dt>Before</dt>
                <dd>{JSON.stringify(entry.before)}</dd>
              </>
            ) : null}
            {entry.after != null ? (
              <>
                <dt>After</dt>
                <dd>{JSON.stringify(entry.after)}</dd>
              </>
            ) : null}
            {entry.ip ? (
              <>
                <dt>IP address</dt>
                <dd>{entry.ip}</dd>
              </>
            ) : null}
            {entry.userAgent ? (
              <>
                <dt>Browser</dt>
                <dd>{entry.userAgent}</dd>
              </>
            ) : null}
          </dl>
        </details>
      ) : null}
    </Card>
  );
}

const SEVERITY_TONE = { INFO: 'neutral', WARN: 'warning', CRITICAL: 'danger' } as const;
const SEVERITY_NAME = { INFO: 'Info', WARN: 'Warning', CRITICAL: 'Critical' } as const;

function SecurityList() {
  const [severity, setSeverity] = useState<'' | SecurityEventEntry['severity']>('');
  const query = useInfiniteQuery({
    queryKey: ['admin', 'security-events', severity],
    queryFn: ({ pageParam }) =>
      api.admin.activity.securityEvents({ severity: severity || undefined, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const events = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Failed sign-ins, blocked requests, payment mismatches and other things the system stopped. A few
        warnings are normal; many in a short time are worth a look.
      </p>
      <Field label="Show" className="max-w-xs">
        <Select value={severity} onChange={(e) => setSeverity(e.target.value as typeof severity)}>
          <option value="">Everything</option>
          <option value="CRITICAL">Critical only</option>
          <option value="WARN">Warnings only</option>
          <option value="INFO">Info only</option>
        </Select>
      </Field>
      {query.isPending ? <p role="status">Loading…</p> : null}
      {query.isError ? <Alert tone="danger">{errorMessage(query.error)}</Alert> : null}
      {query.isSuccess && events.length === 0 ? <p>Nothing here. Good.</p> : null}
      <ul className="flex flex-col gap-2">
        {events.map((event) => (
          <li key={event.id}>
            <Card className="flex flex-col gap-1 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-brand-white">
                  {event.type.replace(/[_.]/g, ' ').toLowerCase()}
                </p>
                <Badge tone={SEVERITY_TONE[event.severity]}>{SEVERITY_NAME[event.severity]}</Badge>
              </div>
              <p className="text-xs">
                <time dateTime={event.createdAt}>{formatLagosDateTime(event.createdAt)}</time>
                {event.ip ? ` · ${event.ip}` : ''}
              </p>
              {event.details != null ? (
                <details className="text-xs">
                  <summary className="cursor-pointer text-brand-blue hover:text-brand-white">Details</summary>
                  <p className="mt-2 break-all font-mono">{JSON.stringify(event.details)}</p>
                </details>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          variant="outline"
          className="self-start"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Loading…' : 'Show older'}
        </Button>
      ) : null}
    </div>
  );
}
