/** Home-screen icons for the door scanner PWA (/scan.webmanifest): 192 and 512 px PNGs. */
import { ImageResponse } from 'next/og';
import { brandHex } from '@/lib/brand';

const SIZES = ['192', '512'] as const;

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }));
}

export async function GET(_request: Request, context: RouteContext<'/scan-icon/[size]'>) {
  const { size } = await context.params;
  const px = size === '512' ? 512 : 192;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: brandHex.black,
      }}
    >
      <svg width={px * 0.78} height={px * 0.78} viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="27" fill="none" stroke={brandHex.pink} strokeWidth="3" />
        <path
          d="M42 20 C37 14 23 14 21 22 C19 29 28 30 32 31.5 C37 33 45 36 42 43 C39 50 25 50 20 44"
          fill="none"
          stroke={brandHex.white}
          strokeWidth="6"
          strokeLinecap="round"
          transform="skewX(-6) translate(3 0)"
        />
      </svg>
    </div>,
    { width: px, height: px },
  );
}
