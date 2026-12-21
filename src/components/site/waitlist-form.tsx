'use client';

/**
 * "Notify me" (waitlist) for parties that aren't on sale yet, or are sold out.
 *
 * - Needs the bot check (Turnstile) and is rate-limited per IP by the API.
 * - The answer is the same whether or not the number was already on the list, so this form can't
 *   be used to find out who is going.
 * - The "tickets are on sale" message was asked for. General SNS news is a separate opt-in,
 *   unticked by default (NDPA 2023), with the same wording as checkout.
 */
import { useCallback, useRef, useState } from 'react';
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from '@/components/site/turnstile';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import { api } from '@/lib/api';
import { CONSENT_TEXT } from '@/lib/checkout';
import { errorMessage } from '@/lib/error-message';
import { waitlistForm } from '@/lib/validators';
import type { PublicTier } from '@/types/api';

type Errors = Partial<Record<'name' | 'phone' | 'email', string>>;

export function WaitlistForm({
  eventSlug,
  soldOut,
  tiers,
}: {
  eventSlug: string;
  /** Sold out (a spot may open up) vs not on sale yet. */
  soldOut: boolean;
  tiers: Pick<PublicTier, 'id' | 'name'>[];
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [tierId, setTierId] = useState('');
  const [news, setNews] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const onToken = useCallback((value: string | null) => setToken(value), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = waitlistForm.safeParse({ name, phone, email });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    if (turnstileSiteKey && !token) {
      setFormError('Please complete the quick “are you human” check.');
      return;
    }
    setBusy(true);
    try {
      await api.public.joinWaitlist(eventSlug, {
        name: parsed.data.name,
        phone: parsed.data.phone,
        ...(parsed.data.email ? { email: parsed.data.email } : {}),
        ...(tierId ? { tierId } : {}),
        consent: { whatsapp: news },
        ...(token ? { turnstileToken: token } : {}),
      });
      setDone(true);
    } catch (error) {
      turnstile.current?.reset();
      setFormError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Alert tone="success">
        You&apos;re on the list. We&apos;ll message you on WhatsApp the moment{' '}
        {soldOut ? 'a spot opens up' : 'tickets go on sale'}.
      </Alert>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby="waitlist-heading"
      className="flex flex-col gap-4 rounded-2xl border border-brand-pink/40 bg-brand-surface p-5"
    >
      <div>
        <h3 id="waitlist-heading" className="text-xl font-bold text-brand-white">
          {soldOut ? 'Sold out. Join the waitlist' : 'Get first access'}
        </h3>
        <p className="mt-1 text-sm">
          {soldOut
            ? 'If tickets come back, people on the waitlist hear first, on WhatsApp.'
            : 'Leave your WhatsApp number and we’ll tell you the moment tickets go on sale.'}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
        </Field>
        <Field label="WhatsApp number" error={errors.phone}>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0803 123 4567"
            maxLength={32}
          />
        </Field>
        <Field label="Email (optional)" error={errors.email}>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" />
        </Field>
        {tiers.length > 1 ? (
          <Field label="Which ticket? (optional)">
            <Select value={tierId} onChange={(e) => setTierId(e.target.value)}>
              <option value="">Any ticket</option>
              {tiers.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>
      <label className="flex items-start gap-3 text-sm">
        <Checkbox checked={news} onChange={(e) => setNews(e.target.checked)} className="mt-0.5" />
        <span>{CONSENT_TEXT.whatsapp}</span>
      </label>
      <p className="text-xs text-brand-grey">
        We only use your number for this message unless you tick the box above.
      </p>
      <Turnstile ref={turnstile} onToken={onToken} action="waitlist" />
      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? 'Adding you…' : 'Notify me'}
        </Button>
      </div>
    </form>
  );
}
