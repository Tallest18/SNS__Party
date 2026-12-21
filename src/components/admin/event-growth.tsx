'use client';

/**
 * Growth cards on the admin event page:
 *  - Referral reward: this party's own rule, or the site-wide one from Settings.
 *  - Waitlist: who is waiting, and the "tickets are on sale" message (host-triggered, at most every
 *    10 minutes, only while tickets are actually on sale; the API enforces all of it).
 *  - Status pack: flyer and countdown cards for the host's own WhatsApp status.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useStaffUser } from '@/components/admin/admin-shell';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import {
  REWARD_LABELS,
  referralRuleForm,
  referralRuleFormValues,
  type ReferralRuleFormValues,
} from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { WAITLIST_STATUS_LABEL, waitlistNotifyWaitMinutes } from '@/lib/growth';
import {
  CARD_SIZES,
  STATUS_PACK_KINDS,
  STATUS_PACK_LABEL,
  daysUntil,
  statusPackPath,
  type CardSize,
} from '@/lib/share-card';
import { formatLagosDateTime } from '@/lib/utils';
import type { AdminEvent, EventReferralSummary, ReferralRule, WaitlistMessage } from '@/types/api';

export function EventGrowth({ event }: { event: AdminEvent }) {
  const user = useStaffUser();
  const can = (permission: string) => user.permissions.includes(permission);
  const upcoming = event.status !== 'PAST' && event.status !== 'CANCELLED';
  return (
    <>
      {can('referrals:manage') ? <ReferralRuleCard eventId={event.id} editable={upcoming} /> : null}
      {can('audience:read') && (event.waitlistEnabled || upcoming) ? (
        <WaitlistCard event={event} canNotify={can('broadcasts:send')} canRemove={can('audience:write')} />
      ) : null}
      {event.status === 'PUBLISHED' ? <StatusPack event={event} /> : null}
    </>
  );
}

// ── Referral reward ──

function ReferralRuleCard({ eventId, editable }: { eventId: string; editable: boolean }) {
  const queryClient = useQueryClient();
  const key = ['admin', 'event', eventId, 'referrals'];
  const summary = useQuery({ queryKey: key, queryFn: () => api.admin.referrals.forEvent(eventId) });
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(rule: ReferralRule | null) {
    setError(null);
    try {
      queryClient.setQueryData(key, await api.admin.referrals.setEventRule(eventId, rule));
      setEditing(false);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  return (
    <section aria-labelledby="referrals-heading" className="flex flex-col gap-4">
      <h2 id="referrals-heading" className="text-2xl font-bold text-brand-white">
        Referrals
      </h2>
      <Card className="flex flex-col gap-4">
        {summary.isPending ? <p role="status">Loading…</p> : null}
        {summary.isError ? <Alert tone="danger">{errorMessage(summary.error)}</Alert> : null}
        {summary.data ? <ReferralSummary summary={summary.data} /> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {summary.data && editable ? (
          editing ? (
            <RuleForm
              rule={summary.data.rule}
              onSave={(rule) => save(rule)}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                {summary.data.usesSiteRule ? 'Set a reward for this party' : 'Change this party’s reward'}
              </Button>
              {!summary.data.usesSiteRule ? (
                <Button size="sm" variant="ghost" onClick={() => void save(null)}>
                  Use the site-wide reward
                </Button>
              ) : null}
            </div>
          )
        ) : null}
      </Card>
    </section>
  );
}

function ReferralSummary({ summary }: { summary: EventReferralSummary }) {
  const { rule, referrals } = summary;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>
        {rule.enabled ? (
          <>
            Reward: <strong className="text-brand-white">{rule.label}</strong> when {rule.friendsNeeded}{' '}
            friend{rule.friendsNeeded === 1 ? '' : 's'} they invited get scanned in.
          </>
        ) : (
          'No referral reward for this party (invite links still work and are counted).'
        )}{' '}
        <Badge>{summary.usesSiteRule ? 'Site-wide setting' : 'This party only'}</Badge>
      </p>
      <p>
        {referrals.paid + referrals.checkedIn} referred tickets bought · {referrals.checkedIn} scanned in ·{' '}
        <span className={referrals.flagged > 0 ? 'text-brand-danger' : undefined}>
          {referrals.flagged} flagged
        </span>{' '}
        · {referrals.rejected} not counted
      </p>
      {summary.rewardsToReview > 0 || referrals.flagged > 0 ? (
        <Link href="/admin/referrals" className="text-brand-blue hover:underline">
          Review {summary.rewardsToReview} reward{summary.rewardsToReview === 1 ? '' : 's'} and{' '}
          {referrals.flagged} flagged referral{referrals.flagged === 1 ? '' : 's'} →
        </Link>
      ) : null}
    </div>
  );
}

/** Used on the event page and in Settings (site-wide rule). */
export function RuleForm({
  rule,
  onSave,
  onCancel,
  submitLabel = 'Save reward',
}: {
  rule: ReferralRule;
  onSave: (rule: ReferralRule) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const form = useForm<ReferralRuleFormValues, unknown, ReferralRule>({
    resolver: zodResolver(referralRuleForm),
    defaultValues: referralRuleFormValues(rule),
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit(onSave)}>
      <label className="flex items-center gap-3 text-sm">
        <Checkbox {...form.register('enabled')} />
        Give a reward for bringing friends
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Friends needed"
          hint="Paid friends who get scanned in at the door"
          error={errors.friendsNeeded?.message}
        >
          <Input inputMode="numeric" {...form.register('friendsNeeded')} />
        </Field>
        <Field label="Reward type">
          <Select {...form.register('reward')}>
            {(Object.keys(REWARD_LABELS) as ReferralRule['reward'][]).map((reward) => (
              <option key={reward} value={reward}>
                {REWARD_LABELS[reward]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="What guests see" hint="“a free drink at the bar”" error={errors.label?.message}>
          <Input maxLength={80} {...form.register('label')} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
        {onCancel ? (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

// ── Waitlist ──

const NOTIFY_LABEL: Record<WaitlistMessage, string> = {
  ON_SALE: 'Message: tickets are on sale',
  SPOTS_OPEN: 'Message: more spots opened',
};

function WaitlistCard({
  event,
  canNotify,
  canRemove,
}: {
  event: AdminEvent;
  canNotify: boolean;
  canRemove: boolean;
}) {
  const queryClient = useQueryClient();
  const key = ['admin', 'event', event.id, 'waitlist'];
  const waitlist = useQuery({ queryKey: key, queryFn: () => api.admin.waitlist.get(event.id) });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [now] = useState(() => new Date());

  async function notify(message: WaitlistMessage) {
    const waiting = waitlist.data?.counts.waiting ?? 0;
    if (!window.confirm(`Send a WhatsApp message to ${waiting} people on the waitlist?`)) return;
    setBusy(true);
    setStatus(null);
    try {
      const { queued } = await api.admin.waitlist.notify(event.id, message);
      setStatus({ tone: 'success', text: `Sending to ${queued} people now.` });
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (failure) {
      setStatus({ tone: 'danger', text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(entryId: string) {
    setBusy(true);
    setStatus(null);
    try {
      await api.admin.waitlist.remove(event.id, entryId);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (failure) {
      setStatus({ tone: 'danger', text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  const data = waitlist.data;
  const wait = data ? waitlistNotifyWaitMinutes(data.lastNotifiedAt, now) : 0;
  const active = data?.entries.filter((e) => e.status !== 'REMOVED') ?? [];
  return (
    <section aria-labelledby="waitlist-heading" className="flex flex-col gap-4">
      <h2 id="waitlist-heading" className="text-2xl font-bold text-brand-white">
        Waitlist
      </h2>
      <Card className="flex flex-col gap-4">
        {!event.waitlistEnabled ? (
          <p className="text-sm">
            The “Notify me” form is off for this party. Turn on <em>Waitlist</em> in the details below to show
            it.
          </p>
        ) : null}
        {waitlist.isPending ? <p role="status">Loading…</p> : null}
        {waitlist.isError ? <Alert tone="danger">{errorMessage(waitlist.error)}</Alert> : null}
        {data ? (
          <>
            <p className="text-sm">
              <strong className="text-brand-white">{data.counts.waiting} waiting</strong> ·{' '}
              {data.counts.notified} messaged · {data.counts.converted} bought a ticket
              {data.lastNotifiedAt ? ` · last message ${formatLagosDateTime(data.lastNotifiedAt)}` : ''}
            </p>
            {canNotify ? (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(NOTIFY_LABEL) as WaitlistMessage[]).map((message) => (
                    <Button
                      key={message}
                      size="sm"
                      variant={message === 'ON_SALE' ? 'primary' : 'outline'}
                      disabled={busy || data.counts.waiting === 0 || wait > 0}
                      onClick={() => void notify(message)}
                    >
                      {NOTIFY_LABEL[message]}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-brand-grey">
                  Only works while tickets are on sale. Each person gets one WhatsApp message with the ticket
                  link.{wait > 0 ? ` You can send again in ${wait} minute${wait === 1 ? '' : 's'}.` : ''}
                </p>
              </div>
            ) : null}
            {status ? <Alert tone={status.tone}>{status.text}</Alert> : null}
            {active.length > 0 ? (
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-brand-blue">
                  See the list ({active.length})
                </summary>
                <ul className="mt-2 flex flex-col divide-y divide-brand-border text-sm">
                  {active.map((entry) => (
                    <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <span className="font-semibold text-brand-white">{entry.name}</span> {entry.phone}
                        {entry.tier ? ` · ${entry.tier}` : ''} · {WAITLIST_STATUS_LABEL[entry.status]} ·
                        joined {formatLagosDateTime(entry.joinedAt)}
                      </span>
                      {canRemove ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => void remove(entry.id)}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        ) : null}
      </Card>
    </section>
  );
}

// ── Status pack ──

function StatusPack({ event }: { event: AdminEvent }) {
  const [size, setSize] = useState<CardSize>('story');
  const [days, setDays] = useState(() => String(Math.max(0, daysUntil(event.startsAt))));
  const dayNumber = /^\d{1,2}$/.test(days) && Number(days) <= 60 ? Number(days) : null;
  const { width, height } = CARD_SIZES[size];

  return (
    <section aria-labelledby="status-pack-heading" className="flex flex-col gap-4">
      <h2 id="status-pack-heading" className="text-2xl font-bold text-brand-white">
        Status pack
      </h2>
      <Card className="flex flex-col gap-4">
        <p className="text-sm">
          Cards for your own WhatsApp status and profile, made from the flyer. Tap one to open it full size,
          or download it.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex gap-2" role="group" aria-label="Card size">
            {(['story', 'square'] as const).map((option) => (
              <Button
                key={option}
                size="sm"
                variant={option === size ? 'secondary' : 'outline'}
                aria-pressed={option === size}
                onClick={() => setSize(option)}
              >
                {option === 'story' ? 'Status (1080×1920)' : 'Square (1080×1080)'}
              </Button>
            ))}
          </div>
          <Field label="Countdown: days to go" className="w-44">
            <Input value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" maxLength={2} />
          </Field>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {STATUS_PACK_KINDS.map((kind) => {
            const src = statusPackPath(event.slug, kind, size, kind === 'countdown' ? dayNumber : null);
            return (
              <li key={kind} className="flex flex-col gap-2">
                <a href={src} target="_blank" rel="noopener noreferrer">
                  {/* A plain <img>: these are generated PNGs (see share-card-panel.tsx). */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`${STATUS_PACK_LABEL[kind]} card`}
                    width={width}
                    height={height}
                    loading="lazy"
                    className="h-auto w-full rounded-xl border border-brand-border bg-brand-surface-raised"
                  />
                </a>
                <a
                  href={src}
                  download={`sns-${event.slug}-${kind}-${size}.png`}
                  className="text-sm font-semibold text-brand-blue hover:underline"
                >
                  Download {STATUS_PACK_LABEL[kind].toLowerCase()}
                </a>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}
