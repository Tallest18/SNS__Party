'use client';

/**
 * Broadcasts (Owner/Admin, `broadcasts:send`): write a message once, choose a segment, test it, then
 * send now or later. Only people who agreed get it, once each, with a way to stop in every message.
 */
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Tabs } from '@/components/admin/tabs';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import {
  BROADCAST_STATUS_LABEL,
  BROADCAST_STATUS_TONE,
  CHANNEL_LABEL,
  people,
  percent,
} from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import { formatLagosDateTime } from '@/lib/utils';
import type { BroadcastSummary } from '@/types/api';
import { BroadcastForm } from './broadcast-form';
import { Messages } from './messages';

type Tab = 'broadcasts' | 'messages';
const TABS: { id: Tab; label: string }[] = [
  { id: 'broadcasts', label: 'Broadcasts' },
  { id: 'messages', label: 'Saved messages' },
];

export function BroadcastsAdmin() {
  const [tab, setTab] = useState<Tab>('broadcasts');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Broadcasts</h1>
        <p className="text-sm">
          Party news on WhatsApp, email or SMS, only to people who said yes. Each person gets one message.
        </p>
      </div>
      <Tabs label="Broadcasts" tabs={TABS} value={tab} onChange={setTab}>
        {tab === 'broadcasts' ? <BroadcastList onWriteMessage={() => setTab('messages')} /> : <Messages />}
      </Tabs>
    </div>
  );
}

function BroadcastList({ onWriteMessage }: { onWriteMessage: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const broadcasts = useQuery({
    queryKey: ['admin', 'broadcasts'],
    queryFn: api.admin.broadcasts.list,
    // Keep the numbers moving while something is going out.
    refetchInterval: (query) => (query.state.data?.some((b) => b.status === 'SENDING') ? 5_000 : false),
  });

  return (
    <div className="flex flex-col gap-4">
      {creating ? (
        <BroadcastForm
          onWriteMessage={onWriteMessage}
          onCancel={() => setCreating(false)}
          onSave={async (input) => {
            const broadcast = await api.admin.broadcasts.create(input);
            toast('Draft saved');
            router.push(`/admin/broadcasts/${broadcast.id}`);
          }}
        />
      ) : (
        <div>
          <Button onClick={() => setCreating(true)}>New broadcast</Button>
        </div>
      )}
      {broadcasts.isPending ? <p role="status">Loading…</p> : null}
      {broadcasts.isError ? <Alert tone="danger">{errorMessage(broadcasts.error)}</Alert> : null}
      {broadcasts.data?.length === 0 ? <Card>No broadcasts yet.</Card> : null}
      <ul className="flex flex-col gap-3">
        {broadcasts.data?.map((broadcast) => (
          <li key={broadcast.id}>
            <BroadcastRow broadcast={broadcast} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function BroadcastRow({ broadcast }: { broadcast: BroadcastSummary }) {
  const { stats } = broadcast;
  const when = broadcast.startedAt ?? broadcast.scheduledAt;
  return (
    <Link href={`/admin/broadcasts/${broadcast.id}`} className="block rounded-2xl">
      <Card className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 hover:border-brand-blue">
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 font-bold text-brand-white">
            {broadcast.name}
            <Badge tone={BROADCAST_STATUS_TONE[broadcast.status]}>
              {BROADCAST_STATUS_LABEL[broadcast.status]}
            </Badge>
          </span>
          <span className="text-sm">
            {broadcast.segment?.name ?? 'Deleted segment'} ·{' '}
            {broadcast.channels.map((c) => CHANNEL_LABEL[c]).join(', then ')}
            {broadcast.event ? ` · ${broadcast.event.title}` : ''}
          </span>
          {when ? <span className="text-sm">{formatLagosDateTime(when)}</span> : null}
        </div>
        {stats.people > 0 ? (
          <span className="text-sm">
            <strong className="text-brand-white">{people(stats.sent)}</strong> · read{' '}
            {percent(stats.read, stats.sent)} · clicked {percent(stats.clicked, stats.sent)}
          </span>
        ) : null}
      </Card>
    </Link>
  );
}
