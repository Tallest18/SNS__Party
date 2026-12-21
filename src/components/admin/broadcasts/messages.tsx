'use client';

/**
 * Saved messages. WhatsApp only delivers party news that Meta approved word for word, so each message
 * shows the exact text and sample values to submit in WhatsApp Manager. Changing the words later
 * means asking for approval again (the API switches "approved" off by itself).
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { insertAt, messageForm, PLACEHOLDERS, type MessageFormValues } from '@/lib/audience';
import { errorMessage } from '@/lib/error-message';
import type { MessageTemplate } from '@/types/api';

const NEW_MESSAGE: MessageFormValues = {
  name: '',
  subject: '',
  body: 'Hey {{first_name}}! {{event}} is on {{date}}. Get your ticket here: {{link}} before they go.',
  waTemplateName: '',
  waLanguage: 'en',
  waApproved: false,
};

export function Messages() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<MessageTemplate | 'new' | null>(null);
  const templates = useQuery({
    queryKey: ['admin', 'message-templates'],
    queryFn: api.admin.messageTemplates.list,
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'message-templates'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'broadcast'] });
  };

  return (
    <div className="flex flex-col gap-4">
      {editing === null ? (
        <div>
          <Button onClick={() => setEditing('new')}>New message</Button>
        </div>
      ) : (
        <MessageEditor
          key={editing === 'new' ? 'new' : editing.id}
          template={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onDone={async () => {
            await refresh();
            setEditing(null);
          }}
        />
      )}
      {templates.isPending ? <p role="status">Loading…</p> : null}
      {templates.isError ? <Alert tone="danger">{errorMessage(templates.error)}</Alert> : null}
      {templates.data?.length === 0 ? <Card>No saved messages yet.</Card> : null}
      <ul className="flex flex-col gap-3">
        {templates.data?.map((template) => (
          <li key={template.id}>
            <MessageRow template={template} onEdit={() => setEditing(template)} onChanged={refresh} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MessageRow({
  template,
  onEdit,
  onChanged,
}: {
  template: MessageTemplate;
  onEdit: () => void;
  onChanged: () => Promise<void>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm(`Delete "${template.name}"?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.admin.messageTemplates.remove(template.id);
      await onChanged();
      toast('Message deleted');
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  async function copyForMeta() {
    try {
      await navigator.clipboard.writeText(template.meta.text);
      toast('Copied. Paste it into WhatsApp Manager.');
    } catch {
      window.prompt('Copy this text:', template.meta.text);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2 font-bold text-brand-white">
          {template.name}
          <Badge tone={template.waApproved ? 'success' : 'warning'}>
            {template.waApproved ? 'Approved by WhatsApp' : 'Not approved on WhatsApp yet'}
          </Badge>
        </span>
        <span className="text-sm">
          {template.usedBy > 0 ? `Used ${template.usedBy} time${template.usedBy === 1 ? '' : 's'}` : ''}
        </span>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm">{template.body}</p>
      {!template.waApproved ? (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand-blue">
            How to get it approved
          </summary>
          <ol className="mt-2 flex list-inside list-decimal flex-col gap-2 text-sm">
            <li>
              In WhatsApp Manager open Message templates → Create template. Choose{' '}
              <strong className="text-brand-white">Marketing</strong>, name it{' '}
              <code className="text-brand-white">{template.waTemplateName ?? 'sns_your_name'}</code>, language{' '}
              <code className="text-brand-white">{template.waLanguage}</code>.
            </li>
            <li>
              Paste this text exactly, including the last line:
              <span className="mt-1 block whitespace-pre-wrap break-words rounded-xl bg-brand-surface-raised p-3 text-brand-white">
                {template.meta.text}
              </span>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => void copyForMeta()}>
                Copy text
              </Button>
            </li>
            <li>
              Sample values:{' '}
              {template.meta.samples.map((sample, i) => `{{${i + 1}}} = ${sample}`).join(' · ') ||
                'none needed'}
            </li>
            <li>
              When Meta approves it (often within a day), come back, press Edit and tick
              &ldquo;Approved&rdquo;.
            </li>
          </ol>
        </details>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={onEdit} disabled={busy}>
          Edit
        </Button>
        {template.usedBy === 0 ? (
          <Button size="sm" variant="danger" onClick={() => void remove()} disabled={busy}>
            Delete
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function MessageEditor({
  template,
  onDone,
  onCancel,
}: {
  template: MessageTemplate | null;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const cursor = useRef<number | null>(null);
  const form = useForm<MessageFormValues>({
    resolver: zodResolver(messageForm),
    defaultValues: template
      ? {
          name: template.name,
          subject: template.subject ?? '',
          body: template.body,
          waTemplateName: template.waTemplateName ?? '',
          waLanguage: template.waLanguage,
          waApproved: template.waApproved,
        }
      : NEW_MESSAGE,
  });
  const { errors, isSubmitting } = form.formState;

  const save = form.handleSubmit(async (values) => {
    setError(null);
    const input = {
      ...values,
      channel: 'WHATSAPP' as const,
      subject: values.subject || null,
      waTemplateName: values.waTemplateName || null,
    };
    try {
      const saved = template
        ? await api.admin.messageTemplates.update(template.id, input)
        : await api.admin.messageTemplates.create(input);
      toast(
        template?.waApproved && !saved.waApproved
          ? 'Saved. The words changed, so WhatsApp must approve it again.'
          : 'Message saved',
        template?.waApproved && !saved.waApproved ? 'info' : 'success',
      );
      await onDone();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  });

  function insert(placeholder: string) {
    const body = form.getValues('body');
    const next = insertAt(body, cursor.current ?? body.length, placeholder);
    form.setValue('body', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
    form.setFocus('body');
  }

  return (
    <Card>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <h2 className="text-xl font-bold text-brand-white">
          {template ? `Edit "${template.name}"` : 'New message'}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name (only you see it)" error={errors.name?.message}>
            <Input maxLength={60} placeholder="New party on sale" {...form.register('name')} />
          </Field>
          <Field
            label="Email subject"
            hint="Needed if you also send by email"
            error={errors.subject?.message}
          >
            <Input maxLength={120} placeholder="{{event}} is on sale" {...form.register('subject')} />
          </Field>
        </div>
        <Field
          label="Message"
          error={errors.body?.message}
          hint="A way to stop is added to the end by itself. Links can only go to the SNS site."
        >
          <Textarea
            className="min-h-36"
            maxLength={1000}
            {...form.register('body')}
            onSelect={(e) => {
              cursor.current = e.currentTarget.selectionStart;
            }}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Add:</span>
          {PLACEHOLDERS.map((placeholder) => (
            <Button key={placeholder} size="sm" variant="outline" onClick={() => insert(placeholder)}>
              {`{{${placeholder}}}`}
            </Button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="WhatsApp template name"
            hint="The name you give it in WhatsApp Manager, e.g. sns_new_party"
            error={errors.waTemplateName?.message}
          >
            <Input autoCapitalize="none" spellCheck={false} {...form.register('waTemplateName')} />
          </Field>
          <Field label="WhatsApp language code" error={errors.waLanguage?.message}>
            <Input autoCapitalize="none" maxLength={6} {...form.register('waLanguage')} />
          </Field>
        </div>
        <label className="flex items-start gap-3 text-sm">
          <Checkbox className="mt-0.5" {...form.register('waApproved')} />
          <span>Approved: WhatsApp Manager shows this exact text as &ldquo;Active&rdquo;.</span>
        </label>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save message'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
