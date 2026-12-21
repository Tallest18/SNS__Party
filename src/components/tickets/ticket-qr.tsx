'use client';

/**
 * Draws a ticket QR in the browser. The signed token never leaves our site (no third-party QR
 * image service). The QR holds only the signed token: no name, phone or email.
 */
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export function TicketQr({ token, label, className }: { token: string; label: string; className?: string }) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(token, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((markup) => {
        if (!cancelled) setSvg(markup);
      })
      .catch(() => {
        if (!cancelled) setSvg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('aspect-square w-full max-w-72 rounded-2xl bg-white p-2', className)}
    >
      {svg ? (
        <div
          className="size-full [&>svg]:size-full"
          // Reviewed exception to react/no-danger: the SVG is generated locally by the qrcode
          // library from our own signed token (base64url characters only), never from user input.
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="flex size-full items-center justify-center text-sm text-brand-black">Loading QR…</div>
      )}
    </div>
  );
}
