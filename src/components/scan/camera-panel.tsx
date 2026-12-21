'use client';

/**
 * The live camera view. Starts on a tap (so sound can play too), keeps the screen awake while
 * scanning, and stops the camera when the page is hidden to save battery.
 */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/card';
import { unlockSound } from '@/lib/scanner/feedback';
import { startQrReader, type QrReader } from '@/lib/scanner/qr-reader';

export function CameraPanel({ onCode, paused }: { onCode: (text: string) => void; paused: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleCode = useEffectEvent((text: string) => {
    if (!paused) onCode(text);
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!on || !video) return;
    let reader: QrReader | null = null;
    let wakeLock: WakeLockSentinel | null = null;
    let cancelled = false;
    startQrReader(video, (text) => handleCode(text)).then(
      (started) => {
        if (cancelled) started.stop();
        else reader = started;
      },
      (failure: unknown) => {
        if (cancelled) return;
        setError(failure instanceof Error ? failure.message : 'The camera could not start.');
        setOn(false);
      },
    );
    navigator.wakeLock?.request('screen').then(
      (lock) => {
        if (cancelled) void lock.release().catch(() => undefined);
        else wakeLock = lock;
      },
      () => undefined,
    );
    const onHidden = () => {
      if (document.visibilityState === 'hidden') setOn(false);
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onHidden);
      reader?.stop();
      void wakeLock?.release().catch(() => undefined);
    };
  }, [on]);

  function start() {
    unlockSound();
    setError(null);
    setOn(true);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-brand-surface sm:aspect-video">
        <video
          ref={videoRef}
          className="size-full object-cover"
          muted
          playsInline
          aria-label="Camera view for scanning ticket QR codes"
          data-testid="scanner-video"
        />
        {on ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-brand-pink/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-brand-white">Point the camera at the ticket QR code.</p>
            <Button size="lg" onClick={start}>
              Start scanning
            </Button>
          </div>
        )}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {on ? (
        <Button variant="outline" onClick={() => setOn(false)}>
          Stop camera
        </Button>
      ) : null}
    </div>
  );
}
