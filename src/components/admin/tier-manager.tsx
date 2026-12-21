'use client';

/** Ticket types for one event: list, add, edit, switch off, delete (if never sold). */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Label, Select, Textarea } from '@/components/ui/input';
import { tierForm, type TierFormValues } from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { useLoyaltyProgramme } from '@/lib/use-loyalty';
import { formatNaira, toLagosInputValue } from '@/lib/utils';
import type { AdminTier, TierInput } from '@/types/api';

const TYPE_LABEL: Record<AdminTier['type'], string> = {
  EARLY_BIRD: 'Early bird',
  REGULAR: 'Regular',
  VIP: 'VIP',
  TABLE: 'Table',
  GROUP_BUNDLE: 'Group bundle',
};

function toFormValues(tier?: AdminTier): TierFormValues {
  return {
    name: tier?.name ?? '',
    description: tier?.description ?? '',
    type: tier?.type ?? 'REGULAR',
    price: tier ? String(tier.priceKobo / 100) : '',
    capacity: tier ? String(tier.capacity) : '100',
    seatsPerUnit: tier ? String(tier.seatsPerUnit) : '1',
    bundleBuyQty: tier?.bundleBuyQty ? String(tier.bundleBuyQty) : '',
    bundlePayQty: tier?.bundlePayQty ? String(tier.bundlePayQty) : '',
    minPerOrder: tier ? String(tier.minPerOrder) : '1',
    maxPerOrder: tier ? String(tier.maxPerOrder) : '10',
    salesStartAt: toLagosInputValue(tier?.salesStartAt),
    salesEndAt: toLagosInputValue(tier?.salesEndAt),
    visibility: tier?.visibility ?? 'PUBLIC',
    unlockCode: '',
    isActive: tier?.isActive ?? true,
    earlyAccessTierId: tier?.earlyAccessTierId ?? '',
    earlyAccessHours: tier?.earlyAccessHours?.toString() ?? '',
  };
}

export function TierManager({
  eventId,
  tiers,
  editable,
  onChanged,
}: {
  eventId: string;
  tiers: AdminTier[];
  editable: boolean;
  onChanged: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState<AdminTier | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(tier: AdminTier) {
    if (!window.confirm(`Delete the "${tier.name}" ticket type?`)) return;
    setError(null);
    try {
      await api.admin.tiers.remove(tier.id);
      await onChanged();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <section aria-labelledby="tiers-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="tiers-heading" className="text-2xl font-bold text-brand-white">
          Ticket types
        </h2>
        {editable && editing === null ? (
          <Button size="sm" onClick={() => setEditing('new')}>
            Add ticket type
          </Button>
        ) : null}
      </div>
      {!editable ? (
        <p className="text-sm">Tickets for past or cancelled events can no longer be changed.</p>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}

      {editing ? (
        <TierEditor
          key={editing === 'new' ? 'new' : editing.id}
          tier={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === 'new') await api.admin.tiers.create(eventId, input);
            else await api.admin.tiers.update(editing.id, input);
            await onChanged();
            setEditing(null);
          }}
        />
      ) : null}

      {tiers.length === 0 ? <p>No ticket types yet.</p> : null}
      <ul className="flex flex-col gap-3">
        {tiers.map((tier) => (
          <li key={tier.id}>
            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-brand-white">{tier.name}</h3>
                  <Badge>{TYPE_LABEL[tier.type]}</Badge>
                  {!tier.isActive ? <Badge tone="warning">Off</Badge> : null}
                  {tier.visibility !== 'PUBLIC' ? (
                    <Badge tone="blue">{tier.visibility === 'HIDDEN' ? 'Hidden' : 'Unlock code'}</Badge>
                  ) : null}
                  {tier.earlyAccessTierId ? (
                    <Badge tone="pink">{tier.earlyAccessHours} h early for members</Badge>
                  ) : null}
                </div>
                {tier.description ? <p className="mt-1 text-sm">{tier.description}</p> : null}
              </div>
              <dl className="flex gap-5 text-sm">
                <div>
                  <dt>Price</dt>
                  <dd className="font-bold text-brand-pink-bright">{formatNaira(tier.priceKobo)}</dd>
                </div>
                <div>
                  <dt>Sold</dt>
                  <dd className="font-bold text-brand-white">
                    {tier.quantitySold}/{tier.capacity}
                  </dd>
                </div>
                <div>
                  <dt>Left</dt>
                  <dd className="font-bold text-brand-white">{tier.remaining}</dd>
                </div>
              </dl>
              {editable ? (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing(tier)}>
                    Edit
                  </Button>
                  {tier.quantitySold === 0 && tier.quantityHeld === 0 ? (
                    <Button variant="danger" size="sm" onClick={() => remove(tier)}>
                      Delete
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TierEditor({
  tier,
  onSave,
  onCancel,
}: {
  tier?: AdminTier;
  onSave: (input: TierInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<TierFormValues, unknown, TierInput>({
    resolver: zodResolver(tierForm),
    defaultValues: toFormValues(tier),
  });
  const { errors, isSubmitting } = form.formState;
  const type = useWatch({ control: form.control, name: 'type' });
  const visibility = useWatch({ control: form.control, name: 'visibility' });
  const earlyFor = useWatch({ control: form.control, name: 'earlyAccessTierId' });
  const loyaltyTiers = useLoyaltyProgramme().data?.tiers ?? [];
  const early = form.register('earlyAccessTierId');

  return (
    <Card className="border-brand-pink/60">
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit(async (input) => {
          setError(null);
          try {
            await onSave(input);
          } catch (e) {
            setError(errorMessage(e));
          }
        })}
      >
        <h3 className="text-lg font-bold text-brand-white sm:col-span-2">
          {tier ? `Edit ${tier.name}` : 'New ticket type'}
        </h3>
        {error ? (
          <Alert tone="danger" className="sm:col-span-2">
            {error}
          </Alert>
        ) : null}
        <Field label="Name" error={errors.name?.message}>
          <Input placeholder="VIP" {...form.register('name')} />
        </Field>
        <Field label="Type" error={errors.type?.message}>
          <Select {...form.register('type')}>
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Price (₦)" hint="e.g. 50000 for ₦50,000. 0 = free." error={errors.price?.message}>
          <Input inputMode="decimal" {...form.register('price')} />
        </Field>
        <Field
          label={type === 'TABLE' ? 'Tables for sale' : 'Tickets for sale'}
          hint={tier && tier.quantitySold > 0 ? `${tier.quantitySold} already sold` : undefined}
          error={errors.capacity?.message}
        >
          <Input inputMode="numeric" {...form.register('capacity')} />
        </Field>
        <Field label="What's included" error={errors.description?.message} className="sm:col-span-2">
          <Textarea
            rows={2}
            placeholder="Food and unlimited cocktails, VIP room, after party (18+)"
            {...form.register('description')}
          />
        </Field>
        {type === 'TABLE' ? (
          <Field label="People per table" error={errors.seatsPerUnit?.message}>
            <Input inputMode="numeric" {...form.register('seatsPerUnit')} />
          </Field>
        ) : null}
        {type === 'GROUP_BUNDLE' ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Buy" error={errors.bundleBuyQty?.message}>
              <Input inputMode="numeric" placeholder="4" {...form.register('bundleBuyQty')} />
            </Field>
            <Field label="Pay for" error={errors.bundlePayQty?.message}>
              <Input inputMode="numeric" placeholder="3" {...form.register('bundlePayQty')} />
            </Field>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Min per order" error={errors.minPerOrder?.message}>
            <Input inputMode="numeric" {...form.register('minPerOrder')} />
          </Field>
          <Field label="Max per order" error={errors.maxPerOrder?.message}>
            <Input inputMode="numeric" {...form.register('maxPerOrder')} />
          </Field>
        </div>
        <Field label="Sales start (optional)" error={errors.salesStartAt?.message}>
          <Input type="datetime-local" {...form.register('salesStartAt')} />
        </Field>
        <Field label="Sales end (optional)" error={errors.salesEndAt?.message}>
          <Input type="datetime-local" {...form.register('salesEndAt')} />
        </Field>
        <Field label="Who can see it" error={errors.visibility?.message}>
          <Select {...form.register('visibility')}>
            <option value="PUBLIC">Everyone</option>
            <option value="HIDDEN">Hidden (staff only)</option>
            <option value="CODE_UNLOCK">Only with an unlock code</option>
          </Select>
        </Field>
        {visibility === 'CODE_UNLOCK' ? (
          <Field
            label={tier?.hasUnlockCode ? 'New unlock code (leave empty to keep)' : 'Unlock code'}
            hint="Stored scrambled: write it down, it can't be shown again."
            error={errors.unlockCode?.message}
          >
            <Input autoComplete="off" {...form.register('unlockCode')} />
          </Field>
        ) : null}
        {visibility === 'PUBLIC' && loyaltyTiers.length > 0 ? (
          <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
            <Field
              label="Early access for members (optional)"
              hint="They get a WhatsApp when it opens. Higher tiers are included."
              error={errors.earlyAccessTierId?.message}
            >
              <Select
                {...early}
                onChange={async (event) => {
                  await early.onChange(event);
                  const chosen = loyaltyTiers.find((t) => t.id === event.target.value);
                  if (chosen && !form.getValues('earlyAccessHours')) {
                    form.setValue('earlyAccessHours', String(chosen.earlyAccessHours ?? 24));
                  }
                }}
              >
                <option value="">Nobody, same time for everyone</option>
                {loyaltyTiers.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </Select>
            </Field>
            {earlyFor ? (
              <Field label="How many hours earlier" error={errors.earlyAccessHours?.message}>
                <Input inputMode="numeric" {...form.register('earlyAccessHours')} />
              </Field>
            ) : null}
          </div>
        ) : null}
        <div className="flex items-center gap-3 sm:col-span-2">
          <Checkbox id="tier-active" {...form.register('isActive')} />
          <Label htmlFor="tier-active">On sale (untick to switch this ticket type off)</Label>
        </div>
        <div className="flex gap-3 sm:col-span-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save ticket type'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
