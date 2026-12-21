/**
 * Tailwind theme: SNS brand tokens.
 *
 * Colours point at the CSS variables defined in src/app/globals.css (the single place the hex
 * values live), so `bg-brand-pink`, `text-brand-grey`, `border-brand-border`... all follow them.
 * Never hard-code hex values in components: use these utilities or var(--brand-*).
 *
 * Loaded by Tailwind v4 through `@config` in globals.css.
 */
import type { Config } from 'tailwindcss';

export const brandColorTokens = [
  'black',
  'surface',
  'surface-raised',
  'border',
  'pink',
  'pink-bright',
  'pink-deep',
  'blue',
  'white',
  'grey',
  'success',
  'warning',
  'danger',
  'whatsapp',
] as const;

const config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: Object.fromEntries(brandColorTokens.map((name) => [name, `var(--brand-${name})`])),
      },
      fontFamily: {
        // Brush-style display face for big headlines only.
        display: ['var(--font-display)', 'Impact', 'Haettenschweiler', 'sans-serif'],
        sans: ['var(--font-body)', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'glow-pink': '0 0 32px -4px var(--brand-pink)',
        'glow-blue': '0 0 32px -4px var(--brand-blue)',
      },
      keyframes: {
        // Scale + fade only: slant comes from `-rotate-*` utilities (the CSS `rotate` property),
        // which would stack with a transform rotate here.
        splash: {
          '0%': { transform: 'scale(0.96)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        splash: 'splash 450ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
      },
    },
  },
} satisfies Config;

export default config;
