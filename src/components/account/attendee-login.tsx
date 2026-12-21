'use client';

/**
 * Attendee sign-in with a one-time code sent on WhatsApp (or email). No passwords. The API answers
 * the same way whether or not the number has tickets, so nobody can check who's a customer.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from '@/components/site/turnstile';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { safeAccountRedirect } from '@/lib/redirect';
import { otpRequestForm, otpVerifyForm } from '@/lib/validators';

type Step =
  { kind: 'request' } | { kind: 'verify'; channel: 'WHATSAPP' | 'EMAIL'; phone?: string; email?: string };

export function AttendeeLogin() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const next = safeAccountRedirect(useSearchParams().get('next'));
  const [channel, setChannel] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'request' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const onToken = useCallback((token: string | null) => setTurnstileToken(token), []);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = otpRequestForm.safeParse(channel === 'EMAIL' ? { channel, email } : { channel, phone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your details');
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError('Please complete the quick “are you human” check.');
      return;
    }
    setBusy(true);
    try {
      await api.auth.requestOtp({ ...parsed.data, ...(turnstileToken ? { turnstileToken } : {}) });
      setStep(
        parsed.data.channel === 'EMAIL'
          ? { kind: 'verify', channel: 'EMAIL', email: parsed.data.email }
          : { kind: 'verify', channel: 'WHATSAPP', phone: parsed.data.phone },
      );
    } catch (err) {
      setError(errorMessage(err));
      turnstile.current?.reset();
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (step.kind !== 'verify') return;
    setError(null);
    const parsed = otpVerifyForm.safeParse({ code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter the 6-digit code');
      return;
    }
    setBusy(true);
    try {
      await api.auth.verifyOtp({
        channel: step.channel,
        ...(step.phone ? { phone: step.phone } : {}),
        ...(step.email ? { email: step.email } : {}),
        code: parsed.data.code,
      });
      // Anything loaded for an earlier session (or for nobody) is out of date now.
      queryClient.clear();
      router.replace(next);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (step.kind === 'verify') {
    return (
      <Card className="flex flex-col gap-4">
        <h1 className="font-display text-4xl text-brand-white">Enter your code</h1>
        <p>
          If {step.channel === 'EMAIL' ? 'that email' : 'that WhatsApp number'} has SNS tickets, we&apos;ve
          sent a 6-digit code. It expires in 5 minutes.
        </p>
        <form onSubmit={verifyCode} noValidate className="flex flex-col gap-4">
          <Field label="6-digit code">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
            />
          </Field>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Sign in'}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setStep({ kind: 'request' });
              setCode('');
              setError(null);
            }}
          >
            Use a different number
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <h1 className="font-display text-4xl text-brand-white">My tickets</h1>
      <p>
        Sign in with the WhatsApp number you bought with (or that a ticket was sent to). No password needed.
      </p>
      <form onSubmit={requestCode} noValidate className="flex flex-col gap-4">
        {channel === 'WHATSAPP' ? (
          <Field label="WhatsApp number">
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
        ) : (
          <Field label="Email">
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="email"
            />
          </Field>
        )}
        <Turnstile ref={turnstile} onToken={onToken} action="otp" />
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button type="submit" disabled={busy}>
          {busy ? 'Sending…' : channel === 'WHATSAPP' ? 'Send my code on WhatsApp' : 'Email me a code'}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setChannel(channel === 'WHATSAPP' ? 'EMAIL' : 'WHATSAPP');
            setError(null);
          }}
        >
          {channel === 'WHATSAPP' ? 'Use email instead' : 'Use WhatsApp instead'}
        </Button>
      </form>
    </Card>
  );
}
