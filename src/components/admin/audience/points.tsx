'use client';

/** A member's points and where they came from, and adding or taking away points by hand. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import {
  POINTS_REASON_LABEL,
  pointsForm,
  pointsText,
  signedPoints,
  type PointsFormValues,
} from '@/lib/loyalty';
import { formatLagosShortDate } from '@/lib/utils';

export function Points({ contactId }: { contactId: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = ['admin', 'loyalty', 'member', contactId];
  const member = useQuery({ queryKey: key, queryFn: () => api.admin.loyalty.member(contactId) });
  const [error, setError] = useState<string | null>(null);
  const form = useForm<PointsFormValues, unknown, z.output<typeof pointsForm>>({
    resolver: zodResolver(pointsForm),
    defaultValues: { points: '', note: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const save = form.handleSubmit(async (input) => {
    setError(null);
    try {
      queryClient.setQueryData(key, await api.admin.loyalty.adjustPoints(contactId, input));
      await queryClient.invalidateQueries({ queryKey: ['admin', 'contact', contactId] });
      form.reset();
      toast(input.points > 0 ? 'Points added' : 'Points taken away');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  });

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Rewards</h2>
        {member.data ? (
          <p className="text-sm">
            {pointsText(member.data.points)}
            {member.data.tier ? ` · ${member.data.tier.name}` : ' · no tier yet'}
          </p>
        ) : null}
      </div>
      {member.isError ? <Alert tone="danger">{errorMessage(member.error)}</Alert> : null}
      <form onSubmit={save} noValidate className="grid items-start gap-3 sm:grid-cols-[8rem_1fr_auto]">
        <Field label="Points" error={errors.points?.message}>
          <Input placeholder="50" maxLength={7} {...form.register('points')} />
        </Field>
        <Field label="Why" error={errors.note?.message} hint="For the team. The guest doesn't see it.">
          <Input placeholder="Birthday gift" maxLength={200} {...form.register('note')} />
        </Field>
        <Button type="submit" variant="outline" className="sm:mt-6" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Add or take away'}
        </Button>
      </form>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {member.data && member.data.history.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Points history</summary>
          <ul className="mt-2 divide-y divide-brand-border text-sm">
            {member.data.history.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-4 py-2">
                <span>
                  {POINTS_REASON_LABEL[entry.reason]}
                  {entry.note ? `: ${entry.note}` : ''} · {formatLagosShortDate(entry.createdAt)}
                </span>
                <span className="font-semibold tabular-nums text-brand-white">
                  {signedPoints(entry.points)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}
