'use client';

/**
 * Promo codes (Owner/Admin, `promo:manage`). The API prices every order; a code only ever lowers
 * a price it worked out itself.
 *
 * - Leave the code empty to get a long random one (SNS-XXXXXXXXXX). Custom codes need 6+ characters,
 *   and guessing is limited by the API (bot check, then a temporary block).
 * - The code, party and discount are fixed once created, so reports match what buyers got.
 * - A code that has been used is kept for the records: switch it off instead of deleting it.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import {
  promoForm,
  promoLimitsForm,
  type PromoFormValues,
  type PromoLimitsFormValues,
} from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import {
  PROMO_STATE_LABEL,
  PROMO_STATE_TONE,
  canDeletePromo,
  promoDiscountText,
  promoUsageText,
} from '@/lib/growth';
import { formatLagosDateTime, formatNaira, toLagosInputValue } from '@/lib/utils';
import type {
  AdminEvent,
  AdminPromoCode,
  PromoCreateInput,
  PromoterOption,
  PromoUpdateInput,
} from '@/types/api';

const NEW_PROMO: PromoFormValues = {
  code: '',
  eventId: '',
  discountType: 'PERCENT',
  percentOff: '10',
  amountOff: '',
  tierIds: [],
  description: '',
  maxUses: '',
  maxUsesPerBuyer: '1',
  startsAt: '',
  expiresAt: '',
  promoterId: '',
};

export function PromoCodes() {
  const queryClient = useQueryClient();
  const [eventFilter, setEventFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<AdminPromoCode | null>(null);
  const key = ['admin', 'promo-codes', eventFilter];
  const promos = useQuery({
    queryKey: key,
    queryFn: () => api.admin.promoCodes.list(eventFilter ? { eventId: eventFilter } : {}),
  });
  const events = useQuery({ queryKey: ['admin', 'events'], queryFn: api.admin.events.list });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'promo-codes'] });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-brand-white">Promo codes</h1>
          <p className="text-sm">
            Discounts for a party or every party. Link a code to a promoter to count their sales.
          </p>
        </div>
        {!creating ? (
          <Button
            onClick={() => {
              setCreating(true);
              setCreated(null);
            }}
          >
            New promo code
          </Button>
        ) : null}
      </div>

      {created ? (
        <Alert tone="success">
          Created <span className="font-mono font-bold">{created.code}</span>. Share it with the people
          it&apos;s for.
        </Alert>
      ) : null}

      {creating ? (
        <PromoCreateForm
          events={events.data ?? []}
          promoters={promos.data?.promoters ?? []}
          onCancel={() => setCreating(false)}
          onCreate={async (input) => {
            const promo = await api.admin.promoCodes.create(input);
            await refresh();
            setCreated(promo);
            setCreating(false);
          }}
        />
      ) : null}

      <Field label="Party" className="max-w-sm">
        <Select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
          <option value="">All codes</option>
          {(events.data ?? []).map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </Select>
      </Field>

      {promos.isPending ? <p role="status">Loading…</p> : null}
      {promos.isError ? <Alert tone="danger">{errorMessage(promos.error)}</Alert> : null}
      {promos.data && promos.data.promoCodes.length === 0 ? <Card>No promo codes yet.</Card> : null}
      <ul className="flex flex-col gap-3">
        {promos.data?.promoCodes.map((promo) => (
          <li key={promo.id}>
            <PromoRow promo={promo} promoters={promos.data.promoters} onChanged={refresh} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function PromoRow({
  promo,
  promoters,
  onChanged,
}: {
  promo: AdminPromoCode;
  promoters: PromoterOption[];
  onChanged: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-lg font-bold text-brand-white">{promo.code}</span>
            <Badge tone={PROMO_STATE_TONE[promo.state]}>{PROMO_STATE_LABEL[promo.state]}</Badge>
            <Badge tone="pink">{promoDiscountText(promo)}</Badge>
          </div>
          <p className="text-sm">
            {promo.event ? promo.event.title : 'Every party'}
            {promo.tiers.length > 0 ? ` · ${promo.tiers.map((t) => t.name).join(', ')} only` : ''}
            {promo.promoter ? ` · promoter: ${promo.promoter.displayName}` : ''}
          </p>
          <p className="text-sm">
            {promoUsageText(promo)}
            {promo.startsAt ? ` · from ${formatLagosDateTime(promo.startsAt)}` : ''}
            {promo.expiresAt ? ` · until ${formatLagosDateTime(promo.expiresAt)}` : ''}
          </p>
          {promo.description ? <p className="text-sm text-brand-grey">{promo.description}</p> : null}
        </div>
        <dl className="flex gap-5 text-sm">
          <div>
            <dt>Paid orders</dt>
            <dd className="font-bold text-brand-white">{promo.stats.paidOrders}</dd>
          </div>
          <div>
            <dt>Revenue</dt>
            <dd className="font-bold text-brand-pink-bright">{formatNaira(promo.stats.revenueKobo)}</dd>
          </div>
          <div>
            <dt>Discount given</dt>
            <dd className="font-bold text-brand-white">{formatNaira(promo.stats.discountKobo)}</dd>
          </div>
        </dl>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void run(() => api.admin.promoCodes.update(promo.id, { isActive: !promo.isActive }))}
        >
          {promo.isActive ? 'Switch off' : 'Switch on'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>
          {editing ? 'Close' : 'Edit limits'}
        </Button>
        {canDeletePromo(promo) ? (
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Delete ${promo.code}? It has never been used.`)) {
                void run(() => api.admin.promoCodes.remove(promo.id));
              }
            }}
          >
            Delete
          </Button>
        ) : null}
      </div>
      {editing ? (
        <PromoLimitsForm
          promo={promo}
          promoters={promoters}
          onSave={async (input) => {
            await api.admin.promoCodes.update(promo.id, input);
            await onChanged();
            setEditing(false);
          }}
        />
      ) : null}
    </Card>
  );
}

function PromoCreateForm({
  events,
  promoters,
  onCancel,
  onCreate,
}: {
  events: AdminEvent[];
  promoters: PromoterOption[];
  onCancel: () => void;
  onCreate: (input: PromoCreateInput) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<PromoFormValues, unknown, PromoCreateInput>({
    resolver: zodResolver(promoForm),
    defaultValues: NEW_PROMO,
  });
  const { errors, isSubmitting } = form.formState;
  const [eventId, discountType] = useWatch({ control: form.control, name: ['eventId', 'discountType'] });
  const tiers = events.find((e) => e.id === eventId)?.tiers ?? [];

  return (
    <Card>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(async (input) => {
          setError(null);
          try {
            await onCreate(input);
          } catch (failure) {
            setError(errorMessage(failure));
          }
        })}
      >
        <h2 className="text-xl font-bold text-brand-white">New promo code</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Code (optional)"
            hint="Leave empty for a long random code that can't be guessed. Custom codes need 6+ characters."
            error={errors.code?.message}
          >
            <Input placeholder="WETWILD10" autoCapitalize="characters" {...form.register('code')} />
          </Field>
          <Field label="Party" error={errors.eventId?.message}>
            <Select {...form.register('eventId', { onChange: () => form.setValue('tierIds', []) })}>
              <option value="">Every party</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Discount">
            <Select {...form.register('discountType')}>
              <option value="PERCENT">Percentage off</option>
              <option value="FIXED">Amount off (₦)</option>
            </Select>
          </Field>
          {discountType === 'PERCENT' ? (
            <Field label="Percent off" error={errors.percentOff?.message}>
              <Input inputMode="numeric" {...form.register('percentOff')} />
            </Field>
          ) : (
            <Field label="Amount off (₦)" hint="Per order" error={errors.amountOff?.message}>
              <Input inputMode="decimal" placeholder="5,000" {...form.register('amountOff')} />
            </Field>
          )}
        </div>

        {tiers.length > 0 ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold text-brand-white">
              Only these ticket types (optional)
            </legend>
            <div className="flex flex-wrap gap-4">
              {tiers.map((tier) => (
                <label key={tier.id} className="flex items-center gap-2 text-sm">
                  <Checkbox value={tier.id} {...form.register('tierIds')} />
                  {tier.name}
                </label>
              ))}
            </div>
            {errors.tierIds?.message ? (
              <p role="alert" className="text-sm text-brand-danger">
                {errors.tierIds.message}
              </p>
            ) : null}
          </fieldset>
        ) : null}

        <LimitFields form={form} promoters={promoters} errors={errors} />

        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating…' : 'Create code'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

type LimitErrors = Partial<Record<keyof PromoLimitsFormValues, { message?: string }>>;

/** Usage limits, dates, promoter and note: shared by "new" and "edit limits". */
function LimitFields({
  form,
  promoters,
  errors,
}: {
  // Both forms share these field names; the register calls are typed against them.
  form: { register: ReturnType<typeof useForm<PromoLimitsFormValues>>['register'] };
  promoters: PromoterOption[];
  errors: LimitErrors;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Total uses (optional)" hint="Empty = no limit" error={errors.maxUses?.message}>
        <Input inputMode="numeric" {...form.register('maxUses')} />
      </Field>
      <Field label="Uses per buyer" hint="Empty = no limit" error={errors.maxUsesPerBuyer?.message}>
        <Input inputMode="numeric" {...form.register('maxUsesPerBuyer')} />
      </Field>
      <Field label="Starts (optional, Lagos time)" error={errors.startsAt?.message}>
        <Input type="datetime-local" {...form.register('startsAt')} />
      </Field>
      <Field label="Expires (optional, Lagos time)" error={errors.expiresAt?.message}>
        <Input type="datetime-local" {...form.register('expiresAt')} />
      </Field>
      <Field label="Promoter (optional)" hint="Their sales and commission include orders with this code.">
        <Select {...form.register('promoterId')}>
          <option value="">None</option>
          {promoters.map((promoter) => (
            <option key={promoter.id} value={promoter.id}>
              {promoter.displayName}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Note (optional)" hint="Only staff see this" error={errors.description?.message}>
        <Input {...form.register('description')} />
      </Field>
    </div>
  );
}

function PromoLimitsForm({
  promo,
  promoters,
  onSave,
}: {
  promo: AdminPromoCode;
  promoters: PromoterOption[];
  onSave: (input: PromoUpdateInput) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<PromoLimitsFormValues, unknown, PromoUpdateInput>({
    resolver: zodResolver(promoLimitsForm),
    defaultValues: {
      description: promo.description ?? '',
      maxUses: promo.maxUses === null ? '' : String(promo.maxUses),
      maxUsesPerBuyer: promo.maxUsesPerBuyer === null ? '' : String(promo.maxUsesPerBuyer),
      startsAt: toLagosInputValue(promo.startsAt),
      expiresAt: toLagosInputValue(promo.expiresAt),
      promoterId: promo.promoter?.id ?? '',
    },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="flex flex-col gap-4 border-t border-brand-border pt-4"
      onSubmit={form.handleSubmit(async (input) => {
        setError(null);
        try {
          await onSave(input);
        } catch (failure) {
          setError(errorMessage(failure));
        }
      })}
    >
      <p className="text-sm">
        The code, party and discount can&apos;t change. Make a new code for a different deal.
      </p>
      <LimitFields form={form} promoters={promoters} errors={errors} />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
