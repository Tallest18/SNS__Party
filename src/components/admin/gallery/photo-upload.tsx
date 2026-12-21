'use client';

/** Choose many photos at once; they are made smaller on this device, then uploaded a few at a time. */
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, Card } from '@/components/ui/card';
import { Label } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/error-message';
import { PHOTO_TYPES, photoCountText } from '@/lib/gallery';
import { uploadPhotos, type UploadProgress, type UploadResult } from '@/lib/photo-upload';

export function PhotoUpload({
  eventId,
  room,
  onDone,
}: {
  eventId: string;
  /** How many more photos fit in the album. */
  room: number;
  onDone: () => Promise<unknown>;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [failed, setFailed] = useState<UploadResult['failed']>([]);
  const [error, setError] = useState<string | null>(null);
  const uploading = progress !== null;

  // Closing the page now would lose the photos that are still on their way.
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [uploading]);

  async function upload() {
    setError(null);
    setFailed([]);
    if (files.length > room) {
      setError(`This album has room for ${photoCountText(room)} more.`);
      return;
    }
    setProgress({ done: 0, total: files.length });
    try {
      const result = await uploadPhotos(eventId, files, setProgress);
      setFailed(result.failed);
      if (result.photos.length > 0) toast(`${photoCountText(result.photos.length)} added`);
    } catch (failure) {
      setError(`${errorMessage(failure)} Photos that were already saved are in the album.`);
    } finally {
      setFiles([]);
      if (input.current) input.current.value = '';
      setProgress(null);
      await onDone();
    }
  }

  return (
    <Card className="flex flex-col items-start gap-3">
      <Label htmlFor={inputId}>Add photos</Label>
      <input
        ref={input}
        id={inputId}
        type="file"
        multiple
        accept={PHOTO_TYPES.join(',')}
        disabled={uploading}
        onChange={(e) => setFiles([...(e.target.files ?? [])])}
        className="w-full text-sm file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-brand-blue file:px-5 file:font-semibold file:text-brand-black"
      />
      {progress ? (
        <div className="w-full" role="status">
          <progress
            value={progress.done}
            max={progress.total}
            aria-label="Uploading photos"
            className="h-2 w-full accent-[var(--brand-blue)]"
          />
          <p className="text-sm">
            {progress.done} of {progress.total}. Keep this page open.
          </p>
        </div>
      ) : (
        <Button onClick={() => void upload()} disabled={files.length === 0}>
          {files.length > 0 ? `Upload ${photoCountText(files.length)}` : 'Upload'}
        </Button>
      )}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {failed.length > 0 ? (
        <Alert tone="warning">
          <p>{photoCountText(failed.length)} could not be added. Choose them again to retry:</p>
          <ul className="mt-1 list-inside list-disc">
            {failed.slice(0, 10).map((item, index) => (
              <li key={`${item.name}-${index}`}>
                {item.name}: {item.reason}
              </li>
            ))}
          </ul>
          {failed.length > 10 ? <p>…and {failed.length - 10} more.</p> : null}
        </Alert>
      ) : null}
    </Card>
  );
}
