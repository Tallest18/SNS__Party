import { describe, expect, it } from 'vitest';
import { timeUntil } from './countdown';

describe('timeUntil', () => {
  const party = '2026-12-19T20:00:00.000Z'; // 9 PM Lagos

  it('splits the time left into days, hours, minutes and seconds', () => {
    expect(timeUntil(party, new Date('2026-12-08T15:28:55.000Z'))).toEqual({
      days: 11,
      hours: 4,
      minutes: 31,
      seconds: 5,
      done: false,
    });
  });

  it('is done at and after the start time', () => {
    expect(timeUntil(party, new Date(party)).done).toBe(true);
    expect(timeUntil(party, new Date('2026-12-20T00:00:00Z')).done).toBe(true);
    expect(timeUntil('not a date').done).toBe(true);
  });
});
