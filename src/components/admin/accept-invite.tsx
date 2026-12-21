'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, ButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { acceptInviteForm } from '@/lib/validators';

/** Invited staff choose their password (the link works once and expires). */
export function AcceptInvite({ token }: { token: string }) {
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(acceptInviteForm),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <h1 className="text-center text-2xl font-bold text-brand-white">Join the SNS team</h1>
      <Card className="flex flex-col gap-4">
        {done ? (
          <>
            <Alert tone="success">Your password is set for {done}. You can sign in now.</Alert>
            <ButtonLink href="/admin/login">Sign in</ButtonLink>
          </>
        ) : (
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={form.handleSubmit(async ({ password }) => {
              setError(null);
              try {
                const result = await api.auth.acceptInvite(token, password);
                setDone(result.email);
              } catch (e) {
                setError(e instanceof ApiError ? e.message : 'Could not reach SNS. Please try again.');
              }
            })}
          >
            {error ? <Alert tone="danger">{error}</Alert> : null}
            <Field
              label="Choose a password"
              hint="At least 12 characters. A short sentence works well."
              error={errors.password?.message}
            >
              <Input type="password" autoComplete="new-password" {...form.register('password')} />
            </Field>
            <Field label="Type it again" error={errors.confirmPassword?.message}>
              <Input type="password" autoComplete="new-password" {...form.register('confirmPassword')} />
            </Field>
            <Button type="submit" disabled={isSubmitting}>
              Set password
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
