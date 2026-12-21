import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import tailwindConfig, { brandColorTokens } from '../../tailwind.config';
import { brandHex, type BrandColor } from './brand';
import { contrastRatio, meetsAA } from './contrast';

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const cssVars: Record<string, string> = Object.fromEntries(
  [...css.matchAll(/--brand-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1]!, m[2]!.toUpperCase()]),
);
const c = (name: BrandColor) => brandHex[name];

describe('brand tokens are defined once and wired everywhere', () => {
  it('globals.css defines every token, with the same values as src/lib/brand.ts', () => {
    expect(Object.keys(cssVars).sort()).toEqual(Object.keys(brandHex).sort());
    for (const [name, hex] of Object.entries(brandHex)) expect(cssVars[name]).toBe(hex);
  });

  it('tailwind.config.ts exposes every token as a brand-* utility backed by its CSS variable', () => {
    const colors = tailwindConfig.theme.extend.colors.brand as Record<string, string>;
    expect([...brandColorTokens].sort()).toEqual(Object.keys(brandHex).sort());
    for (const name of brandColorTokens) expect(colors[name]).toBe(`var(--brand-${name})`);
  });

  it('keeps the original flyer palette (Section 0.1)', () => {
    expect(c('black')).toBe('#0A0A0B');
    expect(c('pink')).toBe('#E5197E');
    expect(c('blue')).toBe('#1EA7E8');
    expect(c('white')).toBe('#FFFFFF');
    expect(c('grey')).toBe('#A1A1AA');
  });
});

describe('WCAG AA contrast on the black theme', () => {
  it.each<[string, BrandColor, BrandColor]>([
    ['white headline text on black', 'white', 'black'],
    ['grey body text on black', 'grey', 'black'],
    ['grey body text on cards', 'grey', 'surface'],
    ['grey body text on raised surfaces', 'grey', 'surface-raised'],
    ['pink-bright small text (prices) on black', 'pink-bright', 'black'],
    ['pink-bright small text on cards', 'pink-bright', 'surface'],
    ['blue links on black', 'blue', 'black'],
    ['white text on pink-deep buttons', 'white', 'pink-deep'],
    ['black text on blue buttons and badges', 'black', 'blue'],
    ['success text on black', 'success', 'black'],
    ['warning text on black', 'warning', 'black'],
    ['danger text on black', 'danger', 'black'],
    ['black text on WhatsApp-green buttons', 'black', 'whatsapp'],
  ])('%s ≥ 4.5:1', (_label, fg, bg) => {
    expect(meetsAA(c(fg), c(bg))).toBe(true);
  });

  it('brand pink on black is for LARGE text and shapes only (4.49:1), hence pink-bright for small text', () => {
    expect(meetsAA(c('pink'), c('black'), 'large')).toBe(true);
    expect(meetsAA(c('pink'), c('black'), 'normal')).toBe(false);
  });

  it('white text on the original brand pink is 4.40:1 (fails AA), hence pink-deep for button fills', () => {
    expect(meetsAA(c('white'), c('pink'))).toBe(false);
    expect(meetsAA(c('white'), c('pink-deep'))).toBe(true);
  });

  it('pink-deep buttons stand out from the black background (non-text contrast ≥ 3:1)', () => {
    expect(contrastRatio(c('pink-deep'), c('black'))).toBeGreaterThanOrEqual(3);
  });

  it('blue fills need black text, not white', () => {
    expect(contrastRatio(c('white'), c('blue'))).toBeLessThan(4.5);
  });
});
