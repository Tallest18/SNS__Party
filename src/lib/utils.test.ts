import { describe, expect, it } from 'vitest';
import { cn, formatLagosDateTime, formatLagosTime, formatNaira } from './utils';

describe('formatNaira (integer kobo in, ₦ out)', () => {
  it('formats whole and fractional naira', () => {
    expect(formatNaira(0)).toBe('₦0');
    expect(formatNaira(1_500_000)).toBe('₦15,000');
    expect(formatNaira(25_000_000)).toBe('₦250,000');
    expect(formatNaira(1_500_050)).toBe('₦15,000.50');
  });

  it('refuses non-integer amounts (floats never reach the UI as money)', () => {
    expect(() => formatNaira(15.5)).toThrow(RangeError);
  });
});

describe('Lagos time', () => {
  it('shows Lagos time whatever the device timezone (UTC+1)', () => {
    expect(formatLagosTime('2026-12-26T22:14:00Z')).toBe('23:14');
    expect(formatLagosTime(new Date('2026-12-26T23:30:00Z'))).toBe('00:30');
  });

  it('formats a full event date', () => {
    const text = formatLagosDateTime('2026-12-26T14:00:00Z');
    expect(text).toContain('26 Dec 2026');
    expect(text).toMatch(/3:00\s?pm/i);
  });
});

describe('cn', () => {
  it('joins truthy class names', () => {
    expect(cn('a', false, 'b', null, undefined, 'c')).toBe('a b c');
  });
});
