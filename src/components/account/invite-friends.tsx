'use client';

/**
 * My tickets → Invite friends: the guest's own invite link for each party, their progress towards
 * the referral reward, and whether they appear on the public leaderboard (off until they choose).
 *
 * Friends only count once they've been scanned in at the door, and the SNS team checks every
 * reward before it's given (Section 3A.1: referral fraud).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, ExternalButtonLink } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { referralProgressText } from '@/lib/referral';
import { formatLagosDate } from '@/lib/utils';
import { leaderboardNameField } from '@/lib/validators';
import type { MyReferral, MyReferralEvent } from '@/types/api';

export function InviteFriends() {
  const referral = useQuery({ queryKey: ['my-referral'], queryFn: api.me.referral });
  if (referral.isPending) return null;
  if (referral.isError) return <Alert tone="danger">{errorMessage(referral.error)}</Alert>;
  const { data } = referral;
  if (data.events.length === 0) return null;

  return (
    <section aria-labelledby="invite-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="invite-heading" className="text-2xl font-bold text-brand-white">
          Invite friends
        </h2>
        <p className="text-sm">
          Share your own link. Friends who buy through it and come to the party count towards your reward.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {data.events.map((event) => (
          <li key={event.slug}>
            <InviteEvent event={event} />
          </li>
        ))}
      </ul>
      <LeaderboardChoice key={`${data.leaderboardOptIn}-${data.leaderboardName}`} referral={data} />
    </section>
  );
}

function InviteEvent({ event }: { event: MyReferralEvent }) {
  const [copied, setCopied] = useState(false);
  const message = event.link ? `Pull up with me to ${event.title}! Get your ticket here: ${event.link}` : '';

  async function copy() {
    if (!event.link) return;
    try {
      await navigator.clipboard.writeText(event.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy your invite link:', event.link);
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-brand-white">{event.title}</p>
        <p className="text-sm">{formatLagosDate(event.startsAt)}</p>
      </div>
      <p className="text-sm">{referralProgressText(event)}</p>
      {event.rewardStatus === 'APPROVED' || event.rewardStatus === 'PAID' ? (
        <Badge tone="success" className="self-start">
          Reward {event.rewardStatus === 'PAID' ? 'given' : 'earned'}
        </Badge>
      ) : null}
      {event.link ? (
        <div className="flex flex-wrap items-center gap-2">
          <code className="max-w-full truncate rounded-lg bg-brand-surface-raised px-3 py-2 text-sm text-brand-white">
            {event.link}
          </code>
          <Button variant="outline" size="sm" onClick={() => void copy()}>
            {copied ? 'Copied ✓' : 'Copy link'}
          </Button>
          <ExternalButtonLink
            variant="whatsapp"
            size="sm"
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          >
            Send on WhatsApp
          </ExternalButtonLink>
        </div>
      ) : null}
    </Card>
  );
}

function LeaderboardChoice({ referral }: { referral: MyReferral }) {
  const queryClient = useQueryClient();
  const [optIn, setOptIn] = useState(referral.leaderboardOptIn);
  const [name, setName] = useState(referral.leaderboardName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const parsed = optIn ? leaderboardNameField.safeParse(name) : null;
    if (parsed && !parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the name');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const updated = await api.me.updateReferral({
        leaderboardOptIn: optIn,
        ...(parsed?.success ? { leaderboardName: parsed.data } : {}),
      });
      queryClient.setQueryData(['my-referral'], updated);
      setSaved(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={save} noValidate className="flex flex-col gap-3">
        <label className="flex items-start gap-3">
          <Checkbox checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5" />
          <span>
            Show me on the party leaderboard
            <span className="block text-sm text-brand-grey">
              Only the name below and how many friends you brought are shown. Never your number.
            </span>
          </span>
        </label>
        {optIn ? (
          <Field label="Name on the leaderboard" error={error ?? undefined} hint="For example “Ada O.”">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} />
          </Field>
        ) : error ? (
          <Alert tone="danger">{error}</Alert>
        ) : null}
        {saved ? <Alert tone="success">Saved.</Alert> : null}
        <div>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
