/**
 * The host's look (Admin → Settings → Look) applied to the public site: her colours become the
 * `--brand-pink*` / `--brand-blue` variables and her headline font becomes `--font-display`, on the
 * public layout only (the admin keeps the default look so it always stays readable).
 *
 * The API already checked the colours for contrast and derived the readable shades; this re-checks
 * the format so nothing but a plain `#RRGGBB` value can reach a style attribute.
 */
import type { CSSProperties } from 'react';
import type { HeadlineFont, SiteTheme } from '@/types/api';

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** The CSS variable each headline font is loaded into (see src/app/layout.tsx). */
export const HEADLINE_FONTS: { value: HeadlineFont; label: string; variable: string }[] = [
  { value: 'knewave', label: 'Knewave (brush, the flyer look)', variable: 'var(--font-knewave)' },
  { value: 'permanent-marker', label: 'Permanent Marker (marker pen)', variable: 'var(--font-marker)' },
  { value: 'bangers', label: 'Bangers (comic, all capitals)', variable: 'var(--font-bangers)' },
];

/** Style for the public layout's wrapper, or undefined when the default look is in use. */
export function themeStyle(theme: SiteTheme | null | undefined): CSSProperties | undefined {
  if (!theme) return undefined;
  const style: Record<string, string> = {};
  const colours = {
    '--brand-pink': theme.pink,
    '--brand-pink-bright': theme.pinkBright,
    '--brand-pink-deep': theme.pinkDeep,
    '--brand-blue': theme.blue,
  };
  if (!theme.isDefault && Object.values(colours).every((value) => HEX.test(value))) {
    Object.assign(style, colours);
  }
  const font = HEADLINE_FONTS.find((f) => f.value === theme.headlineFont);
  if (font && font.value !== 'knewave') style['--font-display'] = font.variable;
  return Object.keys(style).length > 0 ? (style as CSSProperties) : undefined;
}
