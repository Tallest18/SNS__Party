import { describe, expect, it } from 'vitest';
import type { SiteTheme } from '@/types/api';
import { themeStyle } from './theme';

const base: SiteTheme = {
  pink: '#E5197E',
  pinkBright: '#F7449A',
  pinkDeep: '#D6146F',
  blue: '#1EA7E8',
  headlineFont: 'knewave',
  logo: null,
  isDefault: true,
};

describe('themeStyle', () => {
  it('changes nothing for the default look or a missing theme', () => {
    expect(themeStyle(undefined)).toBeUndefined();
    expect(themeStyle(null)).toBeUndefined();
    expect(themeStyle(base)).toBeUndefined();
  });

  it("sets the host's colours and headline font", () => {
    expect(
      themeStyle({
        ...base,
        pink: '#FFD400',
        pinkBright: '#FFD400',
        isDefault: false,
        headlineFont: 'bangers',
      }),
    ).toEqual({
      '--brand-pink': '#FFD400',
      '--brand-pink-bright': '#FFD400',
      '--brand-pink-deep': '#D6146F',
      '--brand-blue': '#1EA7E8',
      '--font-display': 'var(--font-bangers)',
    });
  });

  it('only ever lets plain #RRGGBB colours into the style', () => {
    const style = themeStyle({ ...base, isDefault: false, pink: 'red;background:url(https://evil.test)' });
    expect(style).toBeUndefined();
    expect(themeStyle({ ...base, headlineFont: 'permanent-marker' })).toEqual({
      '--font-display': 'var(--font-marker)',
    });
  });
});
