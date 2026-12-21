'use client';

/**
 * Audience (Owner/Admin, `audience:read`): everyone who bought, joined a waitlist or signed up.
 * Phone numbers and emails are masked here; the full number is one audited click away on a profile.
 */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { Tabs } from '@/components/admin/tabs';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { consentText, people } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { formatLagosShortDate, formatNaira } from '@/lib/utils';
import type { AudienceContact } from '@/types/api';
import { ImportExport } from './import-export';
import { PrivacyRequests } from './privacy-requests';
import { Segments } from './segments';

type Tab = 'people' | 'segments' | 'files' | 'privacy';
const TABS: { id: Tab; label: string }[] = [
  { id: 'people', label: 'People' },
  { id: 'segments', label: 'Segments' },
  { id: 'files', label: 'Import & export' },
  { id: 'privacy', label: 'Privacy requests' },
];

export function AudienceAdmin() {
  const [tab, setTab] = useState<Tab>('people');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Audience</h1>
        <p className="text-sm">
          Your own list: who came, who bought and who agreed to hear from you. Numbers are hidden until you
          open someone&apos;s profile and ask for them.
        </p>
      </div>
      <Tabs label="Audience" tabs={TABS} value={tab} onChange={setTab}>
        {tab === 'people' ? (
          <People />
        ) : tab === 'segments' ? (
          <Segments />
        ) : tab === 'files' ? (
          <ImportExport />
        ) : (
          <PrivacyRequests />
        )}
      </Tabs>
    </div>
  );
}

const PAGE_SIZE = 25;

function People() {
  const [search, setSearch] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [tag, setTag] = useState('');
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search.trim());
  const filters = {
    ...(q.length >= 2 ? { q } : {}),
    ...(segmentId ? { segmentId } : {}),
    ...(tag ? { tag } : {}),
  };
  const list = useQuery({
    queryKey: ['admin', 'audience', filters, page],
    queryFn: () => api.admin.audience.list({ ...filters, page, limit: PAGE_SIZE }),
    placeholderData: (previous) => previous,
  });
  const segments = useQuery({ queryKey: ['admin', 'segments'], queryFn: api.admin.segments.list });
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  /** A new filter starts again from the first page. */
  const change = (set: (value: string) => void) => (value: string) => {
    set(value);
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search" hint="A name or Instagram handle, or a full number or email">
          <Input
            type="search"
            value={search}
            onChange={(e) => change(setSearch)(e.target.value)}
            maxLength={120}
          />
        </Field>
        <Field label="Segment">
          <Select value={segmentId} onChange={(e) => change(setSegmentId)(e.target.value)}>
            <option value="">Everyone</option>
            {segments.data
              ?.filter((s) => s.rules && Object.keys(s.rules).length > 0)
              .map((segment) => (
                <option key={segment.id} value={segment.id}>
                  {segment.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Tag">
          <Select value={tag} onChange={(e) => change(setTag)(e.target.value)}>
            <option value="">Any tag</option>
            {list.data?.tags.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {list.isPending ? <p role="status">Loading…</p> : null}
      {list.isError ? <Alert tone="danger">{errorMessage(list.error)}</Alert> : null}
      {list.data ? (
        <p className="text-sm" role="status">
          {people(list.data.total)}
        </p>
      ) : null}
      {list.data?.total === 0 ? (
        <Card>
          {Object.keys(filters).length > 0
            ? 'Nobody matches. Try a different search.'
            : 'Nobody here yet. People are added when they buy a ticket, join a waitlist or sign up.'}
        </Card>
      ) : null}
      <ul className="flex flex-col gap-2">
        {list.data?.contacts.map((contact) => (
          <li key={contact.id}>
            <PersonRow contact={contact} />
          </li>
        ))}
      </ul>
      {pages > 1 ? (
        <div className="flex items-center gap-3">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm">
            Page {page} of {pages}
          </span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function PersonRow({ contact }: { contact: AudienceContact }) {
  return (
    <Link href={`/admin/audience/${contact.id}`} className="block rounded-2xl">
      <Card className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 hover:border-brand-blue">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 font-semibold text-brand-white">
            {contact.name}
            {contact.loyaltyTier ? <Badge tone="pink">{contact.loyaltyTier}</Badge> : null}
            {contact.flagged ? <Badge tone="danger">Flagged</Badge> : null}
          </span>
          <span className="text-sm">
            {[contact.phone, contact.email].filter(Boolean).join(' · ') || 'No number'}
          </span>
          {contact.tags.length > 0 ? (
            <span className="text-xs text-brand-grey">{contact.tags.map((t) => `#${t}`).join('  ')}</span>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
          <div>
            <dt>Parties</dt>
            <dd className="font-bold text-brand-white">{contact.partiesAttended}</dd>
          </div>
          <div>
            <dt>Spent</dt>
            <dd className="font-bold text-brand-white">{formatNaira(contact.spentKobo)}</dd>
          </div>
          <div>
            <dt>Last came</dt>
            <dd className="text-brand-white">
              {contact.lastAttendedAt ? formatLagosShortDate(contact.lastAttendedAt) : '–'}
            </dd>
          </div>
          <div>
            <dt>Agreed to</dt>
            <dd className="text-brand-white">{consentText(contact.consent)}</dd>
          </div>
        </dl>
      </Card>
    </Link>
  );
}
