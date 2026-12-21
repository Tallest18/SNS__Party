'use client';

/** "Partner with SNS / book us" (Section 4.7). One way to answer, WhatsApp or email, is enough. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from '@/components/site/turnstile';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { ENQUIRY_KIND_LABEL, ENQUIRY_KINDS } from '@/lib/enquiries';
import { errorMessage } from '@/lib/error-message';
import { enquiryForm, type EnquiryFormValues } from '@/lib/validators';

export function EnquiryForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const onToken = useCallback((value: string | null) => setToken(value), []);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues, unknown, z.output<typeof enquiryForm>>({
    resolver: zodResolver(enquiryForm),
    defaultValues: {
      kind: 'BRAND_PARTNERSHIP',
      name: '',
      company: '',
      phone: '',
      email: '',
      preferredDate: '',
      budget: '',
      message: '',
    },
  });
  const isParty = useWatch({ control, name: 'kind' }) === 'PRIVATE_EVENT';

  async function send(values: z.output<typeof enquiryForm>) {
    setFormError(null);
    if (turnstileSiteKey && !token) {
      setFormError('Please complete the quick “are you human” check.');
      return;
    }
    try {
      await api.public.sendEnquiry({ ...values, ...(token ? { turnstileToken: token } : {}) });
      setDone(true);
    } catch (error) {
      turnstile.current?.reset();
      setFormError(errorMessage(error));
    }
  }

  if (done) {
    return (
      <Alert tone="success">
        Thank you! Your message is with the SNS team. We&apos;ll answer on the WhatsApp number or email you
        gave.
      </Alert>
    );
  }

  return (
    <Card>
      <form
        onSubmit={(event) => void handleSubmit(send)(event)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="What is it about?" error={errors.kind?.message} className="sm:col-span-2">
          <Select {...register('kind')}>
            {ENQUIRY_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {ENQUIRY_KIND_LABEL[kind]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Your name" error={errors.name?.message}>
          <Input {...register('name')} autoComplete="name" maxLength={80} />
        </Field>
        <Field label="Company or brand (optional)" error={errors.company?.message}>
          <Input {...register('company')} autoComplete="organization" maxLength={120} />
        </Field>
        <Field label="WhatsApp number" error={errors.phone?.message} hint="Or leave an email instead.">
          <Input
            {...register('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0803 123 4567"
            maxLength={32}
          />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input {...register('email')} type="email" autoComplete="email" />
        </Field>
        <Field
          label={isParty ? 'When is the party? (optional)' : 'Date you have in mind (optional)'}
          error={errors.preferredDate?.message}
        >
          <Input {...register('preferredDate')} type="date" />
        </Field>
        <Field label="Budget (optional)" error={errors.budget?.message}>
          <Input {...register('budget')} placeholder="e.g. ₦2m to ₦5m" maxLength={60} />
        </Field>
        <Field
          label="Tell us about it"
          error={errors.message?.message}
          className="sm:col-span-2"
          hint={
            isParty
              ? 'Where, how many people, and the feeling you want.'
              : 'Your brand, the idea, and what a good result looks like for you.'
          }
        >
          <Textarea {...register('message')} maxLength={2000} className="min-h-32" />
        </Field>
        <div className="flex flex-col items-start gap-3 sm:col-span-2">
          <Turnstile ref={turnstile} onToken={onToken} action="enquiry" />
          {formError ? <Alert tone="danger">{formError}</Alert> : null}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send to SNS'}
          </Button>
          <p className="text-xs">We use these details to answer you, and for nothing else.</p>
        </div>
      </form>
    </Card>
  );
}
