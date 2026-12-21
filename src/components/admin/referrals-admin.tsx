'use client';

/**
 * Referrals (Owner/Admin, `referrals:manage`), Section 3A.1 "referral fraud":
 *
 * - Rewards: a guest earns one when enough friends they referred have been SCANNED IN at the door.
 *   Nothing is given automatically: the host approves (or rejects) each one, then marks it given.
 * - Flagged referrals: the buyer shares a card, device or email with the person who referred them
 *   (or with another order on the same link). They don't count until the host clears them.
 * - Promoters: their sales, clicks and commission (pending until guests are scanned in, then owed).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { commissionField } from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { REWARD_STATUS_LABEL, REWARD_STATUS_TONE, commissionInputValue, commissionText } from '@/lib/growth';
import { ORDER_STATUS_LABEL } from '@/lib/orders';
import { cn, formatLagosDate, formatLagosDateTime, formatNaira } from '@/lib/utils';
import type { AdminPromoter, AdminReward, FlaggedReferral, Referrer, RewardStatus } from '@/types/api';

type Tab = 'rewards' | 'flagged' | 'promoters';
const TABS: { id: Tab; label: string }[] = [
  { id: 'rewards', label: 'Rewards' },
  { id: 'flagged', label: 'Flagged referrals' },
  { id: 'promoters', label: 'Promoters' },
];

export function ReferralsAdmin() {
  const [tab, setTab] = useState<Tab>('rewards');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Referrals</h1>
        <p className="text-sm">
          Friends only count once they&apos;re scanned in at the door, and every reward waits for your OK. Set
          the reward for all parties in Settings, or for one party on its event page.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Referrals">
        {TABS.map((item) => (
          <Button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            size="sm"
            variant={tab === item.id ? 'secondary' : 'outline'}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'rewards' ? <Rewards /> : tab === 'flagged' ? <Flagged /> : <Promoters />}
      </div>
    </div>
  );
}

function ReferrerLine({ referrer }: { referrer: Referrer }) {
  return (
    <span>
      <span className="font-semibold text-brand-white">{referrer.name}</span>{' '}
      {referrer.kind === 'PROMOTER' ? <Badge tone="blue">Promoter</Badge> : null}
      {referrer.phone ? <span className="text-brand-grey"> {referrer.phone}</span> : null}
    </span>
  );
}

// ── Rewards ──

function Rewards() {
  const [status, setStatus] = useState<RewardStatus | ''>('PENDING_REVIEW');
  const rewards = useQuery({
    queryKey: ['admin', 'rewards', status],
    queryFn: () => api.admin.referrals.rewards(status || undefined),
  });
  return (
    <div className="flex flex-col gap-4">
      <Field label="Show" className="max-w-xs">
        <Select value={status} onChange={(e) => setStatus(e.target.value as RewardStatus | '')}>
          <option value="PENDING_REVIEW">To review</option>
          <option value="APPROVED">Approved, not given yet</option>
          <option value="PAID">Given</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All</option>
        </Select>
      </Field>
      {rewards.isPending ? <p role="status">Loading…</p> : null}
      {rewards.isError ? <Alert tone="danger">{errorMessage(rewards.error)}</Alert> : null}
      {rewards.data?.length === 0 ? <Card>Nothing here.</Card> : null}
      <ul className="flex flex-col gap-3">
        {rewards.data?.map((reward) => (
          <li key={reward.id}>
            <RewardRow reward={reward} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function RewardRow({ reward }: { reward: AdminReward }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: 'approve' | 'reject' | 'mark-paid') {
    setBusy(true);
    setError(null);
    try {
      await api.admin.referrals.decideReward(reward.id, action, note.trim() || undefined);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'rewards'] });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const open = reward.status === 'PENDING_REVIEW' || reward.status === 'APPROVED';
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 text-sm">
          <ReferrerLine referrer={reward.referrer} />
          <span>
            {reward.event.title} · {formatLagosDate(reward.event.startsAt)}
          </span>
          <span>
            {reward.friendsCheckedIn} friend{reward.friendsCheckedIn === 1 ? '' : 's'} scanned in ·{' '}
            {reward.label ?? reward.type}
          </span>
          <span className="text-xs text-brand-grey">
            Earned {formatLagosDateTime(reward.createdAt)}
            {reward.reviewedAt ? ` · reviewed ${formatLagosDateTime(reward.reviewedAt)}` : ''}
          </span>
        </div>
        <Badge tone={REWARD_STATUS_TONE[reward.status]}>{REWARD_STATUS_LABEL[reward.status]}</Badge>
      </div>
      {open ? (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Note (optional)" className="min-w-48 flex-1">
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </Field>
          {reward.status === 'PENDING_REVIEW' ? (
            <Button size="sm" disabled={busy} onClick={() => void decide('approve')}>
              Approve
            </Button>
          ) : (
            <Button size="sm" disabled={busy} onClick={() => void decide('mark-paid')}>
              Mark as given
            </Button>
          )}
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void decide('reject')}>
            Reject
          </Button>
        </div>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Card>
  );
}

// ── Flagged referrals ──

function Flagged() {
  const flagged = useQuery({
    queryKey: ['admin', 'flagged-referrals'],
    queryFn: api.admin.referrals.flagged,
  });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        These orders came through someone&apos;s invite link but share a payment card, phone, device or email
        with them (or with another order on the same link). Check the order, then decide whether it counts.
      </p>
      {flagged.isPending ? <p role="status">Loading…</p> : null}
      {flagged.isError ? <Alert tone="danger">{errorMessage(flagged.error)}</Alert> : null}
      {flagged.data?.length === 0 ? <Card>No flagged referrals.</Card> : null}
      <ul className="flex flex-col gap-3">
        {flagged.data?.map((item) => (
          <li key={item.id}>
            <FlaggedRow item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function FlaggedRow({ item }: { item: FlaggedReferral }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: 'clear' | 'reject') {
    if (note.trim().length < 3) {
      setError('Write a short note about what you checked (it goes in the audit log).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.admin.referrals.decideFlagged(item.id, action, note.trim());
      await queryClient.invalidateQueries({ queryKey: ['admin', 'flagged-referrals'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'rewards'] });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-semibold text-brand-danger">{item.reason ?? 'Flagged'}</p>
        <span>
          Referred by <ReferrerLine referrer={item.referrer} />
        </span>
        <span>
          Buyer {item.order.buyerName} {item.order.buyerPhone ?? ''} ·{' '}
          <Link
            href={`/admin/orders?q=${encodeURIComponent(item.order.reference)}`}
            className="font-mono text-brand-blue hover:underline"
          >
            {item.order.reference}
          </Link>{' '}
          · {formatNaira(item.order.totalKobo)} · {ORDER_STATUS_LABEL[item.order.status]}
        </span>
        <span>
          {item.event.title} · flagged {formatLagosDateTime(item.createdAt)}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="What you checked" className="min-w-48 flex-1">
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </Field>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide('clear')}>
          It&apos;s fine, count it
        </Button>
        <Button size="sm" variant="danger" disabled={busy} onClick={() => void decide('reject')}>
          Don&apos;t count it
        </Button>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Card>
  );
}

// ── Promoters ──

function Promoters() {
  const promoters = useQuery({ queryKey: ['admin', 'promoters'], queryFn: api.admin.referrals.promoters });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Promoters sign in at <span className="font-mono text-brand-white">/admin/login</span> and see only
        their own link and sales. Commission is worked out on ticket money (after the card fee):{' '}
        <em>pending</em> until their guests are scanned in, then <em>owed</em>. New promoters are staff
        accounts with the Promoter role, invited by the Owner.
      </p>
      {promoters.isPending ? <p role="status">Loading…</p> : null}
      {promoters.isError ? <Alert tone="danger">{errorMessage(promoters.error)}</Alert> : null}
      {promoters.data?.length === 0 ? <Card>No promoters yet.</Card> : null}
      <ul className="flex flex-col gap-3">
        {promoters.data?.map((promoter) => (
          <li key={promoter.id}>
            <PromoterRow promoter={promoter} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function PromoterRow({ promoter }: { promoter: AdminPromoter }) {
  const queryClient = useQueryClient();
  const [commission, setCommission] = useState(commissionInputValue(promoter.commissionBps));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(input: { commissionBps?: number | null; isActive?: boolean }) {
    setBusy(true);
    setError(null);
    try {
      await api.admin.referrals.updatePromoter(promoter.id, input);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'promoters'] });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  function saveCommission() {
    const parsed = commissionField.safeParse(commission);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the percentage');
      return;
    }
    void update({ commissionBps: parsed.data });
  }

  const { totals } = promoter;
  return (
    <Card className={cn('flex flex-col gap-3', !promoter.isActive && 'opacity-80')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-lg font-bold text-brand-white">
            {promoter.displayName} {!promoter.isActive ? <Badge tone="warning">Paused</Badge> : null}
          </span>
          <span>
            {promoter.email} · link code{' '}
            <span className="font-mono text-brand-white">{promoter.referralCode}</span> · {promoter.clicks}{' '}
            click{promoter.clicks === 1 ? '' : 's'} · {commissionText(promoter.commissionBps)}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:grid-cols-4">
          <div>
            <dt>Orders</dt>
            <dd className="font-bold text-brand-white">
              {totals.orders} ({totals.tickets} tickets)
            </dd>
          </div>
          <div>
            <dt>Ticket money</dt>
            <dd className="font-bold text-brand-pink-bright">{formatNaira(totals.revenueKobo)}</dd>
          </div>
          <div>
            <dt>Commission pending</dt>
            <dd className="font-bold text-brand-white">{formatNaira(totals.commissionPendingKobo)}</dd>
          </div>
          <div>
            <dt>Commission owed</dt>
            <dd className="font-bold text-brand-success">{formatNaira(totals.commissionOwedKobo)}</dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Commission %" hint="Empty = none. Up to 50%." className="w-40">
          <Input value={commission} onChange={(e) => setCommission(e.target.value)} inputMode="decimal" />
        </Field>
        <Button size="sm" variant="outline" disabled={busy} onClick={saveCommission}>
          Save commission
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => void update({ isActive: !promoter.isActive })}
        >
          {promoter.isActive ? 'Pause promoter' : 'Resume promoter'}
        </Button>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Card>
  );
}
