'use client';

/**
 * Bring in an existing contact list (CSV) and download the audience.
 *
 * - The file is checked first (nothing is saved) and the host sees what would happen.
 * - Consent is never assumed (NDPA 2023): only rows marked "yes" count, and only if the host confirms
 *   those people really agreed. Anyone who told SNS to stop stays off.
 * - The download holds real phone numbers, so it needs a 2FA code and is recorded.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useStaffUser } from '@/components/admin/admin-shell';
import { StepUpCancelled, useStepUp } from '@/components/admin/step-up';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api';
import { parseTags, people } from '@/lib/audience';
import { saveFile } from '@/lib/download';
import { errorMessage } from '@/lib/error-message';
import type { ImportResult } from '@/types/api';

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export function ImportExport() {
  const user = useStaffUser();
  return (
    <div className="flex flex-col gap-6">
      {user.permissions.includes('audience:write') ? <ImportContacts /> : null}
      {user.permissions.includes('audience:export') ? <ExportContacts /> : null}
    </div>
  );
}

function ImportContacts() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [csv, setCsv] = useState<string | null>(null);
  const [tag, setTag] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [check, setCheck] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(content: string, dryRun: boolean, consentConfirmed: boolean) {
    const tags = parseTags(tag);
    if (!tags || tags.length > 1) {
      setError('Use one tag: letters, numbers, spaces and dashes.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await api.admin.audience.import(content, {
        dryRun,
        consentConfirmed,
        ...(tags[0] ? { tag: tags[0] } : {}),
      });
      if (dryRun) {
        setCheck(result);
      } else {
        setDone(result);
        setCheck(null);
        setCsv(null);
        toast('Contacts imported');
        await queryClient.invalidateQueries({ queryKey: ['admin', 'audience'] });
        await queryClient.invalidateQueries({ queryKey: ['admin', 'segments'] });
      }
    } catch (failure) {
      setCheck(null);
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function choose(file: File | undefined) {
    setCheck(null);
    setDone(null);
    setError(null);
    setConfirmed(false);
    setCsv(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError('That file is too big. Split it into files under 2 MB (about 5,000 people each).');
      return;
    }
    const content = await file.text();
    setCsv(content);
    await run(content, true, false);
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Import contacts</h2>
        <p className="text-sm">
          A CSV file with a first row naming the columns: <strong>name</strong>, <strong>phone</strong>,
          email, instagram, tags and <strong>consent</strong> (yes or no: did they agree to get SNS
          messages?). In Excel or Google Sheets, use &ldquo;Download as CSV&rdquo;. Nothing is saved until you
          confirm.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tag everyone in this file (optional)" hint="So you can find them later">
          <Input
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            maxLength={30}
            placeholder="whatsapp list"
          />
        </Field>
        <Field label="CSV file">
          <Input
            type="file"
            accept=".csv,text/csv"
            className="h-auto py-2 file:mr-3 file:rounded-full file:border-0 file:bg-brand-blue file:px-4 file:py-1.5 file:font-semibold file:text-brand-black"
            disabled={busy}
            onChange={(e) => void choose(e.target.files?.[0])}
          />
        </Field>
      </div>
      {busy ? <p role="status">Working…</p> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {check && csv ? (
        <div className="flex flex-col gap-3">
          <ImportSummary result={check} />
          {check.consentNeedsConfirmation || confirmed ? (
            <label className="flex items-start gap-3 text-sm">
              <Checkbox
                checked={confirmed}
                disabled={busy}
                className="mt-0.5"
                onChange={(e) => {
                  setConfirmed(e.target.checked);
                  void run(csv, true, e.target.checked);
                }}
              />
              <span>
                The people marked &ldquo;yes&rdquo; really agreed to get SNS messages, and I can show how if
                the NDPC asks. (Leave this unticked to import them without marketing consent.)
              </span>
            </label>
          ) : null}
          <div>
            <Button disabled={busy} onClick={() => void run(csv, false, confirmed)}>
              Import {people(check.added + check.updated + check.unchanged)}
            </Button>
          </div>
        </div>
      ) : null}
      {done ? (
        <Alert tone="success">
          Imported: {done.added} new, {done.updated} updated, {done.unchanged} already up to date
          {done.skipped > 0 ? `, ${done.skipped} skipped` : ''}.
        </Alert>
      ) : null}
    </Card>
  );
}

function ImportSummary({ result }: { result: ImportResult }) {
  const consents = result.consent.whatsapp + result.consent.email + result.consent.sms;
  return (
    <Alert>
      <p className="font-semibold">
        {people(result.rows)} in the file: {result.added} new, {result.updated} updated, {result.unchanged}{' '}
        already up to date, {result.skipped} skipped.
      </p>
      <p>
        Marketing consent: {consents === 0 ? 'none will be recorded' : `WhatsApp ${result.consent.whatsapp}`}
        {consents > 0 ? `, email ${result.consent.email}, SMS ${result.consent.sms}` : ''}.
        {result.keptOptedOut > 0
          ? ` ${result.keptOptedOut} told SNS to stop before, so they stay off the list.`
          : ''}
      </p>
      {result.ignoredColumns.length > 0 ? <p>Columns not used: {result.ignoredColumns.join(', ')}.</p> : null}
      {result.problems.length > 0 ? (
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold">Skipped rows</summary>
          <ul className="mt-1 list-inside list-disc">
            {result.problems.map((problem) => (
              <li key={problem.line}>
                Row {problem.line}: {problem.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Alert>
  );
}

function ExportContacts() {
  const toast = useToast();
  const { run, prompt } = useStepUp();
  const segments = useQuery({ queryKey: ['admin', 'segments'], queryFn: api.admin.segments.list });
  const [segmentId, setSegmentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      saveFile(await run(() => api.admin.audience.export(segmentId || undefined)));
      toast('Download started');
    } catch (failure) {
      if (!(failure instanceof StepUpCancelled)) setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-brand-white">Download contacts</h2>
        <p className="text-sm">
          The file has full phone numbers, so it needs your 2FA code, it&apos;s recorded in the audit log, and
          the host gets an alert. Keep it safe and delete it when you&apos;re done.
        </p>
      </div>
      <Field label="Who" className="max-w-sm">
        <Select value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
          <option value="">Everyone</option>
          {segments.data
            ?.filter((s) => s.rules && Object.keys(s.rules).length > 0)
            .map((segment) => (
              <option key={segment.id} value={segment.id}>
                {segment.name}
              </option>
            ))}
        </Select>
      </Field>
      {prompt}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div>
        <Button variant="outline" disabled={busy} onClick={() => void download()}>
          {busy ? 'Preparing…' : 'Download CSV'}
        </Button>
      </div>
    </Card>
  );
}
