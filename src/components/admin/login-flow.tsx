'use client';

/**
 * Staff sign-in: email + password → 2FA code (Owner/Admin), or first-time 2FA setup with an
 * authenticator app → recovery codes. Tokens are handled by `api` (access token in memory only).
 */
import { zodResolver } from '@hookform/resolvers/zod';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, api, refreshSession } from '@/lib/api';
import { recoveryCodeForm, staffLoginForm, twoFactorForm, type StaffLoginForm } from '@/lib/validators';
import type { EnrollmentStart } from '@/types/api';

type Step =
  | { kind: 'credentials' }
  | { kind: 'mfa'; mfaToken: string }
  | { kind: 'enroll'; enrollmentToken: string; setup: EnrollmentStart }
  | { kind: 'recovery-codes'; codes: string[] };

function message(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
    return error.message;
  }
  return 'Could not reach SNS. Check your connection and try again.';
}

export function LoginFlow({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: 'credentials' });
  const [error, setError] = useState<string | null>(null);

  // Already signed in on this device? Go straight in.
  useEffect(() => {
    let cancelled = false;
    refreshSession().then((ok) => {
      if (ok && !cancelled) router.replace(next);
    });
    return () => {
      cancelled = true;
    };
  }, [next, router]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/brand/sns-wordmark.svg" alt="SNS" width={110} height={55} priority />
        <h1 className="text-2xl font-bold text-brand-white">Staff sign in</h1>
      </div>
      <Card className="flex flex-col gap-5">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {step.kind === 'credentials' ? (
          <CredentialsStep
            onError={setError}
            onDone={async (result) => {
              setError(null);
              if (result.status === 'OK') router.replace(next);
              else if (result.status === 'MFA_REQUIRED') setStep({ kind: 'mfa', mfaToken: result.mfaToken });
              else {
                try {
                  const setup = await api.auth.startEnrollment(result.enrollmentToken);
                  setStep({ kind: 'enroll', enrollmentToken: result.enrollmentToken, setup });
                } catch (e) {
                  setError(message(e));
                }
              }
            }}
          />
        ) : null}
        {step.kind === 'mfa' ? (
          <MfaStep
            mfaToken={step.mfaToken}
            onError={setError}
            onDone={() => {
              setError(null);
              router.replace(next);
            }}
          />
        ) : null}
        {step.kind === 'enroll' ? (
          <EnrollStep
            enrollmentToken={step.enrollmentToken}
            setup={step.setup}
            onError={setError}
            onDone={(codes) => {
              setError(null);
              setStep({ kind: 'recovery-codes', codes });
            }}
          />
        ) : null}
        {step.kind === 'recovery-codes' ? (
          <div className="flex flex-col gap-4">
            <Alert tone="warning">
              Save these recovery codes somewhere safe (not on this phone). Each one works once if you lose
              your authenticator app. They won&apos;t be shown again.
            </Alert>
            <ol className="grid grid-cols-2 gap-2 font-mono text-brand-white">
              {step.codes.map((code) => (
                <li key={code} className="rounded-lg bg-brand-surface-raised px-3 py-2 text-center">
                  {code}
                </li>
              ))}
            </ol>
            <Button onClick={() => router.replace(next)}>I&apos;ve saved them, continue</Button>
          </div>
        ) : null}
      </Card>
      <p className="text-center text-xs">
        Never share your password or codes. SNS staff will never ask for them on WhatsApp.
      </p>
    </main>
  );
}

function CredentialsStep({
  onDone,
  onError,
}: {
  onDone: (result: Awaited<ReturnType<typeof api.auth.login>>) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const form = useForm<StaffLoginForm>({
    resolver: zodResolver(staffLoginForm),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          await onDone(await api.auth.login(values.email, values.password));
        } catch (e) {
          onError(message(e));
        }
      })}
    >
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="username" {...form.register('email')} />
      </Field>
      <Field label="Password" error={errors.password?.message}>
        <Input type="password" autoComplete="current-password" {...form.register('password')} />
      </Field>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Continue'}
      </Button>
    </form>
  );
}

function MfaStep({
  mfaToken,
  onDone,
  onError,
}: {
  mfaToken: string;
  onDone: () => void;
  onError: (m: string) => void;
}) {
  const [useRecovery, setUseRecovery] = useState(false);
  const codeForm = useForm({ resolver: zodResolver(twoFactorForm), defaultValues: { code: '' } });
  const recoveryForm = useForm({
    resolver: zodResolver(recoveryCodeForm),
    defaultValues: { recoveryCode: '' },
  });

  if (useRecovery) {
    return (
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={recoveryForm.handleSubmit(async ({ recoveryCode }) => {
          try {
            await api.auth.verifyMfa(mfaToken, { recoveryCode });
            onDone();
          } catch (e) {
            onError(message(e));
          }
        })}
      >
        <Field label="Recovery code" error={recoveryForm.formState.errors.recoveryCode?.message}>
          <Input autoComplete="off" placeholder="K7M4Q-2XD9P" {...recoveryForm.register('recoveryCode')} />
        </Field>
        <Button type="submit" disabled={recoveryForm.formState.isSubmitting}>
          Sign in
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setUseRecovery(false)}>
          Use my authenticator app instead
        </Button>
      </form>
    );
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={codeForm.handleSubmit(async ({ code }) => {
        try {
          await api.auth.verifyMfa(mfaToken, { code });
          onDone();
        } catch (e) {
          onError(message(e));
        }
      })}
    >
      <Field label="6-digit code from your authenticator app" error={codeForm.formState.errors.code?.message}>
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          {...codeForm.register('code')}
        />
      </Field>
      <Button type="submit" disabled={codeForm.formState.isSubmitting}>
        Sign in
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setUseRecovery(true)}>
        Lost your phone? Use a recovery code
      </Button>
    </form>
  );
}

function EnrollStep({
  enrollmentToken,
  setup,
  onDone,
  onError,
}: {
  enrollmentToken: string;
  setup: EnrollmentStart;
  onDone: (codes: string[]) => void;
  onError: (m: string) => void;
}) {
  const form = useForm({ resolver: zodResolver(twoFactorForm), defaultValues: { code: '' } });
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(async ({ code }) => {
        try {
          const result = await api.auth.confirmEnrollment(enrollmentToken, code);
          onDone(result.recoveryCodes ?? []);
        } catch (e) {
          onError(message(e));
        }
      })}
    >
      <p>
        Owners and admins protect their account with an authenticator app (Google Authenticator, Authy,
        1Password…). Scan this code, then enter the 6 digits it shows.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- data: URL QR code generated by our API */}
      <img
        src={setup.qrCodeDataUrl}
        alt="QR code for your authenticator app"
        width={200}
        height={200}
        className="mx-auto rounded-xl bg-brand-white p-2"
      />
      <details className="text-sm">
        <summary className="cursor-pointer text-brand-blue">Can&apos;t scan? Enter this key instead</summary>
        <code className="mt-2 block break-all rounded-lg bg-brand-surface-raised p-3 text-brand-white">
          {setup.secret}
        </code>
      </details>
      <Field label="6-digit code" error={form.formState.errors.code?.message}>
        <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} {...form.register('code')} />
      </Field>
      <Button type="submit" disabled={form.formState.isSubmitting}>
        Turn on 2FA and sign in
      </Button>
    </form>
  );
}
