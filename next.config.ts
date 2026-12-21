import type { NextConfig } from 'next';

/**
 * Security headers for every page (Section 3A.3 / 3A.4).
 *
 * CSP note: Next.js App Router injects inline bootstrap scripts, so `script-src` needs
 * 'unsafe-inline' unless every page is rendered dynamically with a per-request nonce, which
 * would rule out ISR for event pages. Everything else is locked down (no framing, no plugins,
 * no foreign form targets, connections only to our API + Turnstile + Paystack). See DECISIONS.md D-11.
 */
const isDev = process.env.NODE_ENV !== 'production';
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').origin;
// Only ask browsers to upgrade http → https when the site really is served over https;
// otherwise a local production build (`npm start` on http://localhost) would break its own assets.
const servedOverHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://');

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://challenges.cloudflare.com https://js.paystack.co`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self'",
  // Door scanner: its service worker (/scan-sw.js) and install manifest (/scan.webmanifest).
  "worker-src 'self'",
  "manifest-src 'self'",
  // api.cloudinary.com: admins upload flyers straight to Cloudinary with a signature from our API.
  `connect-src 'self' ${apiOrigin} https://api.cloudinary.com https://challenges.cloudflare.com https://api.paystack.co${isDev ? ' ws:' : ''}`,
  'frame-src https://challenges.cloudflare.com https://checkout.paystack.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(servedOverHttps ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Camera is needed by the door scanner (/scan) on our own origin only.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(self)' },
];

const nextConfig: NextConfig = {
  // Normally .next. A separate folder lets a check build run without disturbing a running `next start`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  reactStrictMode: true,
  // The share-card and status-pack images read the flyers and wordmark from public/brand on the server.
  outputFileTracingIncludes: {
    '/share-card/**': ['./public/brand/**/*'],
    '/status-pack/**': ['./public/brand/**/*'],
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // The scanner's service worker must never be cached, so a fix reaches every door phone.
      {
        source: '/scan-sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
};

export default nextConfig;
