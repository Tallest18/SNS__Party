/**
 * Artwork for the guest share cards and the host's status pack (spec §4.4), drawn by
 * ImageResponse (Satori). Satori only does flexbox: every element with more than one child is
 * `display: flex`, and images have fixed sizes. Text uses the default font (Geist); see
 * DECISIONS.md D-75.
 */
import type { ReactElement } from 'react';
import { brandHex } from './brand';
import { CARD_SIZES, type CardSize } from './share-card';

const SHADE = {
  story:
    'linear-gradient(180deg, rgba(10,10,11,0.6) 0%, rgba(10,10,11,0.05) 20%, rgba(10,10,11,0.2) 42%, rgba(10,10,11,0.92) 66%, #0A0A0B 100%)',
  square:
    'linear-gradient(180deg, rgba(10,10,11,0.6) 0%, rgba(10,10,11,0.1) 24%, rgba(10,10,11,0.75) 55%, #0A0A0B 92%)',
} as const;

const NO_FLYER_BACKGROUND = `radial-gradient(circle at 15% 15%, ${brandHex.pink}66, transparent 45%), radial-gradient(circle at 90% 85%, ${brandHex.blue}55, transparent 45%), ${brandHex.black}`;

/** Full-bleed flyer (or the brand gradient), a dark shade for legible text, and the pink→blue bar. */
function Backdrop({ size, flyer, shade }: { size: CardSize; flyer: string | null; shade: string }) {
  const { width, height } = CARD_SIZES[size];
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, width, height, display: 'flex' }}>
      {flyer ? (
        // eslint-disable-next-line @next/next/no-img-element -- Satori draws plain <img>
        <img
          src={flyer}
          alt=""
          width={width}
          height={height}
          style={{ position: 'absolute', top: 0, left: 0, width, height, objectFit: 'cover' }}
        />
      ) : (
        <div
          style={{ position: 'absolute', top: 0, left: 0, width, height, background: NO_FLYER_BACKGROUND }}
        />
      )}
      <div style={{ position: 'absolute', top: 0, left: 0, width, height, background: shade }} />
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width,
          height: 14,
          background: `linear-gradient(90deg, ${brandHex.pink}, ${brandHex.blue})`,
        }}
      />
    </div>
  );
}

function Wordmark({ src, width }: { src: string | null; width: number }) {
  if (!src) {
    return (
      <div style={{ display: 'flex', fontSize: width * 0.42, color: brandHex.pink, lineHeight: 1 }}>SNS</div>
    );
  }
  // The wordmark's viewBox is 320×168.
  // eslint-disable-next-line @next/next/no-img-element -- Satori draws plain <img>
  return <img src={src} alt="SNS" width={width} height={Math.round((width * 168) / 320)} />;
}

function TopRow({ wordmark, dateLine, size }: { wordmark: string | null; dateLine: string; size: CardSize }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Wordmark src={wordmark} width={size === 'story' ? 240 : 190} />
      <div
        style={{
          display: 'flex',
          fontSize: size === 'story' ? 32 : 28,
          letterSpacing: 3,
          color: brandHex.white,
          background: 'rgba(10,10,11,0.7)',
          border: `2px solid ${brandHex.blue}`,
          borderRadius: 999,
          padding: '12px 26px',
        }}
      >
        {dateLine}
      </div>
    </div>
  );
}

export interface ShareCardArtProps {
  size: CardSize;
  flyer: string | null;
  wordmark: string | null;
  headline: string;
  firstName: string | null;
  dateLine: string;
  qr: string;
  link: string;
}

/** The guest's "I'm pulling up to SNS …" card with their invite link and its QR. */
export function ShareCardArt(props: ShareCardArtProps): ReactElement {
  const story = props.size === 'story';
  const { width, height } = CARD_SIZES[props.size];
  const pad = story ? 72 : 56;
  return (
    <div
      style={{
        width,
        height,
        display: 'flex',
        position: 'relative',
        background: brandHex.black,
        color: brandHex.white,
      }}
    >
      <Backdrop size={props.size} flyer={props.flyer} shade={SHADE[props.size]} />
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width,
          height,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: `${pad + 10}px ${pad}px ${story ? 110 : pad}px`,
        }}
      >
        <TopRow wordmark={props.wordmark} dateLine={props.dateLine} size={props.size} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              fontSize: story ? 104 : 72,
              lineHeight: 1.04,
              letterSpacing: -2,
              color: brandHex.white,
            }}
          >
            {props.headline}
          </div>
          {props.firstName ? (
            <div
              style={{
                display: 'flex',
                marginTop: story ? 24 : 14,
                fontSize: story ? 46 : 36,
                color: brandHex['pink-bright'],
              }}
            >
              {`— ${props.firstName}`}
            </div>
          ) : null}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              marginTop: story ? 56 : 30,
              padding: story ? 28 : 22,
              borderRadius: 32,
              background: 'rgba(20,20,23,0.88)',
              border: `3px solid ${brandHex.pink}`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws plain <img> */}
            <img
              src={props.qr}
              alt=""
              width={story ? 230 : 170}
              height={story ? 230 : 170}
              style={{ borderRadius: 14 }}
            />
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                marginLeft: story ? 36 : 28,
                width: width - pad * 2 - (story ? 230 + 36 + 56 : 170 + 28 + 44) - 6,
              }}
            >
              <div style={{ display: 'flex', fontSize: story ? 44 : 36, color: brandHex.white }}>
                Pull up with me
              </div>
              <div style={{ display: 'flex', marginTop: 8, fontSize: story ? 28 : 24, color: brandHex.grey }}>
                Scan or tap the link for tickets
              </div>
              <div
                style={{
                  display: 'flex',
                  marginTop: 14,
                  fontSize: story ? 27 : 25,
                  color: brandHex.blue,
                  wordBreak: 'break-all',
                }}
              >
                {props.link}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface StatusPackArtProps {
  size: CardSize;
  flyer: string | null;
  wordmark: string | null;
  title: string;
  dateLine: string;
  /** "3 days to go", "Tickets almost gone"; null = the flyer card. */
  callout: string | null;
  link: string;
}

/** The host's WhatsApp status cards: flyer, countdown, "tickets almost gone". Public data only. */
export function StatusPackArt(props: StatusPackArtProps): ReactElement {
  const story = props.size === 'story';
  const { width, height } = CARD_SIZES[props.size];
  const pad = story ? 72 : 56;
  // The tall flyer card shows the WHOLE flyer (a square flyer would lose its sides as a
  // full-bleed background) over a darkened copy of itself.
  const wholeFlyer = !props.callout && story && props.flyer !== null;
  // The plain flyer card keeps the flyer readable: a lighter shade, text only at the bottom.
  const shade = props.callout
    ? SHADE[props.size]
    : wholeFlyer
      ? 'rgba(10,10,11,0.82)'
      : 'linear-gradient(180deg, rgba(10,10,11,0) 55%, rgba(10,10,11,0.85) 85%, #0A0A0B 100%)';
  return (
    <div
      style={{
        width,
        height,
        display: 'flex',
        position: 'relative',
        background: brandHex.black,
        color: brandHex.white,
      }}
    >
      <Backdrop size={props.size} flyer={props.flyer} shade={shade} />
      {wholeFlyer ? (
        // eslint-disable-next-line @next/next/no-img-element -- Satori draws plain <img>
        <img
          src={props.flyer!}
          alt=""
          width={width}
          height={1350}
          style={{ position: 'absolute', top: 270, left: 0, width, height: 1350, objectFit: 'contain' }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width,
          height,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: props.callout || wholeFlyer ? 'space-between' : 'flex-end',
          padding: `${pad + 10}px ${pad}px ${story ? 110 : pad}px`,
        }}
      >
        {props.callout || wholeFlyer ? (
          <TopRow wordmark={props.wordmark} dateLine={props.dateLine} size={props.size} />
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {props.callout ? (
            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                fontSize: story ? 120 : 92,
                lineHeight: 1,
                letterSpacing: -3,
                color: brandHex.white,
                background: brandHex['pink-deep'],
                padding: story ? '18px 30px 26px' : '14px 24px 20px',
                borderRadius: 24,
              }}
            >
              {props.callout}
            </div>
          ) : null}
          <div
            style={{
              display: 'flex',
              marginTop: props.callout ? (story ? 40 : 26) : 0,
              fontSize: props.callout ? (story ? 64 : 50) : story ? 56 : 44,
              lineHeight: 1.08,
              color: brandHex.white,
            }}
          >
            {props.title}
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: story ? 28 : 18,
            }}
          >
            <div
              style={{ display: 'flex', fontSize: story ? 36 : 30, color: brandHex.blue, letterSpacing: 2 }}
            >
              {props.callout || wholeFlyer ? props.link : props.dateLine}
            </div>
            {props.callout || wholeFlyer ? null : (
              <div style={{ display: 'flex', fontSize: story ? 32 : 26, color: brandHex.grey }}>
                {props.link}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
