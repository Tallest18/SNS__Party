'use client';

/**
 * Short "it worked" / "it didn't" messages after an action. Announced to screen readers through one
 * polite live region. Errors that need fixing also stay next to the form; a toast goes away.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'danger' | 'info';
interface Toast {
  id: number;
  tone: Tone;
  text: string;
}

const SHOW_MS = 5_000;
const MAX_SHOWN = 3;

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => undefined);

/** `const toast = useToast(); toast('Saved')` */
export function useToast(): (text: string, tone?: Tone) => void {
  return useContext(ToastContext);
}

const TONE_CLASS: Record<Tone, string> = {
  success: 'border-brand-success/60',
  danger: 'border-brand-danger/60',
  info: 'border-brand-blue/60',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (text: string, tone: Tone = 'success') => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(1 - MAX_SHOWN), { id, tone, text }]);
      setTimeout(() => dismiss(id), SHOW_MS);
    },
    [dismiss],
  );
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto flex max-w-sm flex-col gap-2 print:hidden"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-start justify-between gap-3 rounded-xl border bg-brand-surface-raised px-4 py-3 text-sm text-brand-white shadow-lg shadow-black/50',
              TONE_CLASS[toast.tone],
            )}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Close message"
              className="-mr-2 -mt-1 size-7 shrink-0 rounded-full text-brand-grey hover:text-brand-white"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
