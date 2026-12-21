'use client';

/** A native <dialog>: focus stays inside, Esc closes it, and the focus goes back where it was. */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    // No close() on clean-up: it would fire onClose when React re-runs effects in development.
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-h-[94dvh] w-[min(56rem,calc(100vw-1.5rem))] rounded-2xl border border-brand-border bg-brand-surface p-5 text-brand-grey backdrop:bg-brand-black/80"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 id={titleId} className="text-xl font-bold text-brand-white">
          {title}
        </h2>
        <Button
          size="icon"
          variant="ghost"
          className="-mr-2 -mt-2 shrink-0"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
        >
          <span aria-hidden="true" className="text-2xl">
            ×
          </span>
        </Button>
      </div>
      {children}
    </dialog>
  );
}
