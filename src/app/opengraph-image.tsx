/** Default share card (1200×630) for pages without their own flyer. Event pages use the flyer. */
import { ImageResponse } from 'next/og';
import { brandHex } from '@/lib/brand';

export const alt = 'SNS · Sugar & Secrets: house parties in Lagos';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 80,
        background: `radial-gradient(circle at 15% 20%, ${brandHex.pink}55, transparent 45%), radial-gradient(circle at 90% 90%, ${brandHex.blue}44, transparent 40%), ${brandHex.black}`,
        color: brandHex.white,
      }}
    >
      <div style={{ fontSize: 180, fontWeight: 900, color: brandHex.pink, lineHeight: 1 }}>SNS</div>
      <div style={{ fontSize: 64, fontWeight: 800, marginTop: 16 }}>Sugar &amp; Secrets</div>
      <div style={{ fontSize: 34, color: brandHex.grey, marginTop: 24 }}>
        House parties in Lagos · Tickets on the official site
      </div>
    </div>,
    size,
  );
}
