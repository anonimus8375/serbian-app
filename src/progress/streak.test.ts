import { describe, expect, it } from 'vitest';
import { dayKey, dayNumber, keyOfDay } from './dates.ts';
import { practisedToday, streak } from './streak.ts';

describe('streak', () => {
  it('is 0 with no practice', () => {
    expect(streak([], '2026-12-21')).toBe(0);
  });

  it('counts consecutive days ending today', () => {
    expect(streak(['2026-12-19', '2026-12-20', '2026-12-21'], '2026-12-21')).toBe(3);
  });

  it('keeps yesterday’s streak until the day is over', () => {
    expect(streak(['2026-12-19', '2026-12-20'], '2026-12-21')).toBe(2);
    expect(practisedToday(['2026-12-20'], '2026-12-21')).toBe(false);
  });

  it('breaks after a missed day', () => {
    expect(streak(['2026-12-18', '2026-12-19'], '2026-12-21')).toBe(0);
    expect(streak(['2026-12-15', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'], '2026-12-21')).toBe(5);
  });

  it('works across months and years', () => {
    expect(streak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
    expect(streak(['2028-02-28', '2028-02-29', '2028-03-01'], '2028-03-01')).toBe(3);
  });
});

describe('dates', () => {
  it('round-trips day keys and numbers', () => {
    expect(keyOfDay(dayNumber('2026-03-29'))).toBe('2026-03-29');
    expect(dayNumber('2026-03-30') - dayNumber('2026-03-29')).toBe(1);
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
