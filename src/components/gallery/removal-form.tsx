'use client';

/**
 * "Please take this photo down" (Section 4.7). Nobody has to sign in or explain. The answer never
 * says who is tagged in the photo.
 */
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from '@/components/site/turnstile';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/error-message';

export function RemovalForm({ photoId, onClose }: { photoId: string; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const onToken = useCallback((value: string | null) => setToken(value), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (turnstileSiteKey && !token) {
      setError('Please complete the quick “are you human” check.');
      return;
    }
    setBusy(true);
    try {
      await api.public.requestPhotoRemoval(photoId, {
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(token ? { turnstileToken: token } : {}),
      });
      setDone(true);
    } catch (failure) {
      turnstile.current?.reset();
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert tone="success">Got it. The SNS team has been told and will take care of this photo.</Alert>
        <Button size="sm" variant="outline" onClick={onClose}>
          Back to the photo
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <p className="text-sm">
        In this photo, or know someone who is? Ask us and we&apos;ll take it off the website.
      </p>
      <Field label="Anything we should know? (optional)">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </Field>
      <Turnstile ref={turnstile} onToken={onToken} action="photo-removal" />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Sending…' : 'Ask to remove this photo'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
