'use client';

/**
 * "Get first access on WhatsApp" (home page). The box starts unticked and must be ticked by the
 * person (NDPA 2023). The answer is the same for numbers SNS already knows.
 */
import Link from 'next/link';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from '@/components/site/turnstile';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { CONSENT_TEXT } from '@/lib/checkout';
import { errorMessage } from '@/lib/error-message';
import { subscribeForm } from '@/lib/validators';

type Errors = Partial<Record<'name' | 'phone' | 'consent', string>>;

export function SubscribeForm() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const onToken = useCallback((value: string | null) => setToken(value), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = subscribeForm.safeParse({ name, phone, consent });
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
      await api.public.subscribe({ ...parsed.data, ...(token ? { turnstileToken: token } : {}) });
      setDone(true);
    } catch (error) {
      turnstile.current?.reset();
      setFormError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="first-access"
      aria-labelledby="first-access-heading"
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-10"
    >
      <div className="grid gap-6 rounded-3xl border border-brand-pink/40 bg-brand-surface p-6 md:grid-cols-2 md:p-10">
        <div>
          <h2 id="first-access-heading" className="font-display text-4xl text-brand-white">
            Get first access on <span className="text-brand-blue">WhatsApp</span>
          </h2>
          <p className="mt-4">
            Hear about the next SNS before anyone else: dates, secret locations and early tickets. A few
            messages around each party, never spam.
          </p>
        </div>
        {done ? (
          <Alert tone="success" className="self-center">
            You&apos;re on the list. The next secret comes to your WhatsApp first. Reply STOP any time to
            leave.
          </Alert>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Field label="Your name" error={errors.name}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={80}
              />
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
            <div className="flex flex-col gap-1.5">
              <label className="flex items-start gap-3 text-sm">
                <Checkbox
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  aria-invalid={errors.consent ? true : undefined}
                  aria-describedby={errors.consent ? 'first-access-consent-error' : undefined}
                  className="mt-0.5"
                />
                <span>
                  {CONSENT_TEXT.whatsapp}{' '}
                  <Link href="/privacy" className="text-brand-blue hover:underline">
                    Privacy
                  </Link>
                </span>
              </label>
              {errors.consent ? (
                <p id="first-access-consent-error" role="alert" className="text-sm text-brand-danger">
                  {errors.consent}
                </p>
              ) : null}
            </div>
            <Turnstile ref={turnstile} onToken={onToken} action="subscribe" />
            {formError ? <Alert tone="danger">{formError}</Alert> : null}
            <div>
              <Button type="submit" variant="whatsapp" disabled={busy}>
                {busy ? 'Adding you…' : 'Join the list'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
