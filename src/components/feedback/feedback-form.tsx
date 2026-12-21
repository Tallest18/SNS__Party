'use client';

/**
 * "How was it?" (Section 4.7): stars, a comment, and an unticked "you may show this on the website".
 * The link in the thank-you message is personal, so there is nothing to sign in to. Opening it again
 * shows the earlier answer, which can be changed while feedback is open.
 */
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';
import { cn } from '@/lib/utils';
import type { FeedbackForm as Form } from '@/types/api';

const RATINGS = [
  { value: 1, label: 'Not good' },
  { value: 2, label: 'Could be better' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Great' },
  { value: 5, label: 'Best party ever' },
];

export function FeedbackPage({ token }: { token: string }) {
  const form = useQuery({
    queryKey: ['feedback', token],
    queryFn: () => api.public.feedback(token),
    staleTime: Infinity,
  });
  if (form.isPending) return <p role="status">Loading…</p>;
  if (form.isError) return <Alert tone="danger">{errorMessage(form.error)}</Alert>;
  return <FeedbackFields token={token} form={form.data} />;
}

function FeedbackFields({ token, form }: { token: string; form: Form }) {
  const [rating, setRating] = useState(form.mine?.rating ?? 0);
  const [comment, setComment] = useState(form.mine?.comment ?? '');
  const [allowPublic, setAllowPublic] = useState(form.mine?.allowPublic ?? false);
  const [displayName, setDisplayName] = useState(form.mine?.displayName ?? form.suggestedName ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState<number | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (rating === 0) {
      setError('Tap a star to rate the party.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.public.sendFeedback(token, {
        rating,
        comment: comment.trim() || null,
        displayName: displayName.trim() || null,
        allowPublic,
      });
      setEarned(result.pointsEarned);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (earned !== null) {
    return (
      <Card className="flex flex-col items-start gap-4">
        <h2 className="font-display text-4xl text-brand-white">Thank you, {form.firstName}</h2>
        <p>
          We read every answer.{' '}
          {earned > 0 ? (
            <>
              You earned <strong className="text-brand-white">{earned} points</strong>.
            </>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/events">See what&apos;s next</ButtonLink>
          {earned > 0 ? (
            <ButtonLink href="/account/rewards" variant="outline">
              My rewards
            </ButtonLink>
          ) : null}
        </div>
      </Card>
    );
  }

  const chosen = RATINGS.find((r) => r.value === rating);
  return (
    <Card>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <p>
          Hi {form.firstName}! How was <strong className="text-brand-white">{form.event.title}</strong>?
          {form.points > 0 && !form.mine ? ` Your answer earns you ${form.points} points.` : ''}
        </p>
        <fieldset>
          <legend className="text-sm font-semibold text-brand-white">Your rating</legend>
          <div className="mt-1 flex items-center">
            {RATINGS.map(({ value, label }) => (
              <label key={value} className="cursor-pointer">
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="peer sr-only"
                />
                <span className="sr-only">
                  {value} {value === 1 ? 'star' : 'stars'}: {label}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-12 items-center justify-center rounded-xl text-4xl peer-focus-visible:outline-3 peer-focus-visible:outline-brand-blue',
                    value <= rating ? 'text-brand-pink-bright' : 'text-brand-grey',
                  )}
                >
                  {value <= rating ? '★' : '☆'}
                </span>
              </label>
            ))}
          </div>
          <p aria-hidden="true" className="h-5 text-sm">
            {chosen?.label}
          </p>
        </fieldset>
        <Field label="What should we keep, and what should we change? (optional)">
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} />
        </Field>
        {comment.trim() ? (
          <div className="flex flex-col gap-4 rounded-xl border border-brand-border p-4">
            <label className="flex items-start gap-3 text-sm">
              <Checkbox
                className="mt-0.5"
                checked={allowPublic}
                onChange={(e) => setAllowPublic(e.target.checked)}
              />
              <span>SNS may show my comment on the website, with the name below.</span>
            </label>
            {allowPublic ? (
              <Field label="Name to show">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  autoComplete="off"
                />
              </Field>
            ) : null}
          </div>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? 'Sending…' : form.mine ? 'Change my answer' : 'Send'}
        </Button>
      </form>
    </Card>
  );
}
