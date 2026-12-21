'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useStaffUser } from '@/components/admin/admin-shell';
import { RuleForm } from '@/components/admin/event-growth';
import {
  FeesSection,
  IntegrationsSection,
  LookSection,
  OtherSettings,
  SponsorsSection,
} from '@/components/admin/site-settings';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { brandForm, shareHeadlineField, type BrandFormValues } from '@/lib/admin-forms';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { formatPhoneInternational } from '@/lib/phone';
import type { BrandSettings, GrowthSettings } from '@/types/api';

export default function SettingsPage() {
  const user = useStaffUser();
  const brand = useQuery({ queryKey: ['admin', 'brand'], queryFn: api.admin.settings.getBrand });
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-4xl text-brand-white">Settings</h1>
      {brand.isPending ? <p role="status">Loading…</p> : null}
      {brand.isError ? <Alert tone="danger">{errorMessage(brand.error)}</Alert> : null}
      {brand.data ? <BrandForm key={JSON.stringify(brand.data)} brand={brand.data} /> : null}
      <LookSection />
      <SponsorsSection />
      <GrowthSection />
      <FeesSection canChange={user.permissions.includes('settings:billing')} />
      <IntegrationsSection />
      <OtherSettings />
    </div>
  );
}

/** Referral reward for every party (a party can have its own) and the share-card headline. */
function GrowthSection() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const growth = useQuery({ queryKey: ['admin', 'growth'], queryFn: api.admin.settings.getGrowth });

  async function save(input: Partial<GrowthSettings>) {
    try {
      queryClient.setQueryData(['admin', 'growth'], await api.admin.settings.updateGrowth(input));
      toast('Saved', 'success');
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  }

  if (growth.isPending) return null;
  if (growth.isError) return <Alert tone="danger">{errorMessage(growth.error)}</Alert>;
  return (
    <>
      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold text-brand-white">Referral reward (all parties)</h2>
          <p className="text-sm">
            Guests earn it when enough friends they invited are scanned in at the door. You approve each
            reward in Referrals before it&apos;s given. A party can have its own reward on its event page.
          </p>
        </div>
        <RuleForm
          key={JSON.stringify(growth.data.referralRule)}
          rule={growth.data.referralRule}
          onSave={(referralRule) => save({ referralRule })}
        />
      </Card>
      <HeadlineForm
        key={growth.data.shareHeadline}
        headline={growth.data.shareHeadline}
        onSave={(shareHeadline) => save({ shareHeadline })}
      />
    </>
  );
}

function HeadlineForm({ headline, onSave }: { headline: string; onSave: (value: string) => Promise<void> }) {
  const [value, setValue] = useState(headline);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = shareHeadlineField.safeParse(value);
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? 'Check the headline');
            return;
          }
          setError(null);
          setBusy(true);
          await onSave(parsed.data);
          setBusy(false);
        }}
      >
        <h2 className="text-xl font-bold text-brand-white">Share card headline</h2>
        <Field
          label="Headline"
          hint="{event} becomes the party name and {theme} its theme, e.g. “I'm pulling up to {event}”."
          error={error ?? undefined}
        >
          <Input value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} />
        </Field>
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save headline'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function BrandForm({ brand }: { brand: BrandSettings }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<BrandFormValues, unknown, Partial<BrandSettings>>({
    resolver: zodResolver(brandForm),
    defaultValues: {
      tagline: brand.tagline ?? '',
      instagramHandle: brand.instagramHandle ? `@${brand.instagramHandle}` : '',
      whatsappNumber: formatPhoneInternational(brand.whatsappNumber),
      domain: brand.domain ?? '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <Card>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(async (input) => {
          setError(null);
          try {
            await api.admin.settings.updateBrand(input);
            await queryClient.invalidateQueries({ queryKey: ['admin', 'brand'] });
            toast('Saved. The public site updates within a minute.', 'success');
          } catch (e) {
            setError(errorMessage(e));
          }
        })}
      >
        <h2 className="text-xl font-bold text-brand-white">Brand &amp; contact</h2>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Field
          label="WhatsApp number"
          hint="Guests chat to this number, and the interim “Get tickets” button opens it."
          error={errors.whatsappNumber?.message}
        >
          <Input
            type="tel"
            autoComplete="tel"
            placeholder="0903 066 9440"
            {...form.register('whatsappNumber')}
          />
        </Field>
        <Field label="Instagram handle" error={errors.instagramHandle?.message}>
          <Input placeholder="@sugarandsecrets" {...form.register('instagramHandle')} />
        </Field>
        <Field label="Tagline" error={errors.tagline?.message}>
          <Input {...form.register('tagline')} />
        </Field>
        <Field
          label="Website domain"
          hint="Shown in the “avoid fake tickets” notice, e.g. sns.ng"
          error={errors.domain?.message}
        >
          <Input placeholder="sns.ng" {...form.register('domain')} />
        </Field>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
