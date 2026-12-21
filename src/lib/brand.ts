/**
 * Brand values for places that can't use CSS variables (OG images via ImageResponse, share
 * cards, <meta name="theme-color">). MUST match the --brand-* variables in src/app/globals.css;
 * brand.test.ts fails if they drift.
 */
export const brandHex = {
  black: '#0A0A0B',
  surface: '#141417',
  'surface-raised': '#1C1C21',
  border: '#2A2A31',
  pink: '#E5197E',
  'pink-bright': '#F7449A',
  'pink-deep': '#D6146F',
  blue: '#1EA7E8',
  white: '#FFFFFF',
  grey: '#A1A1AA',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#F87171',
  whatsapp: '#25D366',
} as const;

export type BrandColor = keyof typeof brandHex;
