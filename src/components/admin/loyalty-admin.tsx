'use client';

/** The loyalty programme (Section 4.8): how points are earned, the tiers, and what each tier gives. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { people } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import {
  EMPTY_LOYALTY_TIER,
  loyaltyRulesForm,
  loyaltyTierForm,
  loyaltyTierFormValues,
  pointsText,
  tierPerks,
  type LoyaltyRulesFormValues,
  type LoyaltyTierFormValues,
} from '@/lib/loyalty';
import { LOYALTY_KEY, useLoyaltyProgramme } from '@/lib/use-loyalty';
import type { LoyaltyProgramme, LoyaltyTierInput } from '@/types/api';

type Tier = LoyaltyProgramme['tiers'][number];

export function LoyaltyAdmin() {
  const programme = useLoyaltyProgramme();
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-4xl text-brand-white">Loyalty</h1>
        <p className="text-sm">
          Guests collect points, move up a tier, and see it all under “My rewards”. Points are never spent, so
          nobody loses their tier by using a perk.
        </p>
      </div>
      {programme.isPending ? <p role="status">Loading…</p> : null}
      {programme.isError ? <Alert tone="danger">{errorMessage(programme.error)}</Alert> : null}
      {programme.data ? (
        <>
          <Rules key={JSON.stringify(programme.data.rules)} programme={programme.data} />
          <Tiers programme={programme.data} />
        </>
      ) : null}
    </div>
  );
}

/** Every change answers with the whole programme, so the screen always shows what the API stored. */
function useSave() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  async function save(action: () => Promise<LoyaltyProgramme>, done: string): Promise<boolean> {
    setError(null);
    try {
      queryClient.setQueryData(LOYALTY_KEY, await action());
      toast(done);
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    }
  }
  return { save, error };
}

function Rules({ programme: { rules } }: { programme: LoyaltyProgramme }) {
  const { save, error } = useSave();
  const form = useForm<LoyaltyRulesFormValues, unknown, z.output<typeof loyaltyRulesForm>>({
    resolver: zodResolver(loyaltyRulesForm),
    defaultValues: {
      enabled: rules.enabled,
      nairaPerPoint: String(rules.koboPerPoint / 100),
      checkInPoints: String(rules.checkInPoints),
      referralPoints: String(rules.referralPoints),
      feedbackPoints: String(rules.feedbackPoints),
    },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <Card>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(async (input) => {
          await save(() => api.admin.loyalty.updateRules(input), 'Rules saved');
        })}
      >
        <h2 className="text-xl font-bold text-brand-white">How points are earned</h2>
        <label className="flex items-start gap-3">
          <Checkbox className="mt-0.5" {...form.register('enabled')} />
          <span>
            <span className="font-semibold text-brand-white">The programme is on</span>
            <span className="block text-sm">
              Off: no new points, member prices or early access. Points people have are kept.
            </span>
          </span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="1 point for every ₦ … spent" error={errors.nairaPerPoint?.message}>
            <Input inputMode="numeric" {...form.register('nairaPerPoint')} />
          </Field>
          <Field label="For coming to a party" error={errors.checkInPoints?.message}>
            <Input inputMode="numeric" {...form.register('checkInPoints')} />
          </Field>
          <Field label="For bringing a friend" error={errors.referralPoints?.message}>
            <Input inputMode="numeric" {...form.register('referralPoints')} />
          </Field>
          <Field label="For giving feedback" error={errors.feedbackPoints?.message}>
            <Input inputMode="numeric" {...form.register('feedbackPoints')} />
          </Field>
        </div>
        <p className="text-sm">
          New rules count from now on. A friend counts once they have paid and been scanned in at the door.
        </p>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button type="submit" className="self-start" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save rules'}
        </Button>
      </form>
    </Card>
  );
}

function Tiers({ programme }: { programme: LoyaltyProgramme }) {
  const { save, error } = useSave();
  const [editing, setEditing] = useState<Tier | 'new' | null>(null);

  return (
    <section aria-labelledby="tiers-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tiers-heading" className="text-2xl font-bold text-brand-white">
            Tiers
          </h2>
          <p className="text-sm">
            {people(programme.members)} with points
            {programme.membersWithoutTier > 0 ? `, ${programme.membersWithoutTier} below the first tier` : ''}
            .
          </p>
        </div>
        {editing === null && programme.tiers.length < programme.maxTiers ? (
          <Button size="sm" onClick={() => setEditing('new')}>
            Add tier
          </Button>
        ) : null}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {editing ? (
        <TierForm
          key={editing === 'new' ? 'new' : editing.id}
          tier={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSave={async (input) => {
            const saved = await save(
              () =>
                editing === 'new'
                  ? api.admin.loyalty.createTier(input)
                  : api.admin.loyalty.updateTier(editing.id, input),
              'Tier saved',
            );
            if (saved) setEditing(null);
          }}
        />
      ) : null}
      {programme.tiers.length === 0 ? <p>No tiers yet. Add the first one, for example “Sugar”.</p> : null}
      <ol className="grid gap-4 md:grid-cols-3">
        {programme.tiers.map((tier) => (
          <li key={tier.id}>
            <Card className="flex h-full flex-col gap-3">
              <div>
                <h3 className="text-lg font-bold text-brand-white">{tier.name}</h3>
                <p className="text-sm">
                  From {pointsText(tier.minPoints)} · {people(tier.members)}
                </p>
              </div>
              <ul className="flex flex-1 list-inside list-disc flex-col gap-1 text-sm">
                {tierPerks(tier).map((perk) => (
                  <li key={perk}>{perk}</li>
                ))}
              </ul>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(tier)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    const question = `Delete “${tier.name}”? Its ${people(tier.members)} move to the tier below and keep their points.`;
                    if (!window.confirm(question)) return;
                    void save(() => api.admin.loyalty.removeTier(tier.id), 'Tier deleted');
                  }}
                >
                  Delete
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TierForm({
  tier,
  onSave,
  onCancel,
}: {
  tier: Tier | null;
  onSave: (input: LoyaltyTierInput) => Promise<void>;
  onCancel: () => void;
}) {
  const form = useForm<LoyaltyTierFormValues, unknown, LoyaltyTierInput>({
    resolver: zodResolver(loyaltyTierForm),
    defaultValues: tier ? loyaltyTierFormValues(tier) : EMPTY_LOYALTY_TIER,
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <Card className="border-brand-pink/60">
      <form noValidate onSubmit={form.handleSubmit(onSave)} className="grid gap-4 sm:grid-cols-2">
        <h3 className="text-lg font-bold text-brand-white sm:col-span-2">
          {tier ? `Edit ${tier.name}` : 'New tier'}
        </h3>
        <Field label="Name" error={errors.name?.message}>
          <Input placeholder="Inner Circle" maxLength={40} {...form.register('name')} />
        </Field>
        <Field label="Starts at (points)" error={errors.minPoints?.message}>
          <Input inputMode="numeric" placeholder="500" {...form.register('minPoints')} />
        </Field>
        <Field
          label="Member price: % off tickets"
          hint="Given at checkout when they sign in. Empty = none."
          error={errors.discount?.message}
        >
          <Input inputMode="decimal" placeholder="10" {...form.register('discount')} />
        </Field>
        <Field
          label="Early access: hours"
          hint="A suggestion. You switch it on for each ticket type, on the event page."
          error={errors.earlyAccessHours?.message}
        >
          <Input inputMode="numeric" placeholder="24" {...form.register('earlyAccessHours')} />
        </Field>
        <label className="flex items-start gap-3 sm:col-span-2">
          <Checkbox className="mt-0.5" {...form.register('priorityEntry')} />
          <span>
            <span className="font-semibold text-brand-white">Priority line at the door</span>
            <span className="block text-sm">The scanner shows it when their ticket is checked.</span>
          </span>
        </label>
        <Field
          label="Other perks (one per line)"
          hint="Shown to guests. You give these yourself, like a free drink."
          error={errors.perks?.message}
          className="sm:col-span-2"
        >
          <Textarea rows={3} {...form.register('perks')} />
        </Field>
        <div className="flex gap-3 sm:col-span-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save tier'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
