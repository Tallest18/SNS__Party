'use client';

/**
 * Cloudflare Turnstile bot check (Section 3A.4). The API verifies the token server-side; this only
 * renders the widget. Without NEXT_PUBLIC_TURNSTILE_SITE_KEY it renders nothing (local dev).
 * Tokens are single-use: call `reset()` (via the ref) after a failed submit.
 */
import Script from 'next/script';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

export interface TurnstileHandle {
  reset(): void;
}

export function Turnstile({
  onToken,
  ref,
  action,
}: {
  onToken: (token: string | null) => void;
  ref?: Ref<TurnstileHandle>;
  action: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(() => typeof window !== 'undefined' && Boolean(window.turnstile));

  const render = useCallback(() => {
    if (!turnstileSiteKey || !container.current || !window.turnstile || widgetId.current) return;
    widgetId.current = window.turnstile.render(container.current, {
      sitekey: turnstileSiteKey,
      action,
      theme: 'dark',
      callback: (token: string) => onToken(token),
      'expired-callback': () => onToken(null),
      'error-callback': () => onToken(null),
    });
  }, [action, onToken]);

  useEffect(() => {
    if (loaded) render();
    return () => {
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [loaded, render]);

  useImperativeHandle(ref, () => ({
    reset() {
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
      onToken(null);
    },
  }));

  if (!turnstileSiteKey) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setLoaded(true)}
      />
      <div ref={container} className="min-h-[65px]" />
    </>
  );
}
