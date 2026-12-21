import { describe, expect, it } from 'vitest';
import { grade, introduce, isDue, isWeak } from './srs.ts';

describe('spaced repetition', () => {
  it('schedules a new card for tomorrow', () => {
    const c = introduce(100);
    expect(c.due).toBe(101);
    expect(isDue(c, 100)).toBe(false);
    expect(isDue(c, 101)).toBe(true);
  });

  it('brings a card missed in the lesson back today', () => {
    const c = introduce(100, { missed: true });
    expect(isDue(c, 100)).toBe(true);
    expect(c.lapses).toBe(1);
  });

  it('grows the interval with each right answer', () => {
    let c = introduce(0);
    const intervals: number[] = [];
    let day = c.due;
    for (let i = 0; i < 5; i++) {
      c = grade(c, true, day);
      intervals.push(c.interval);
      day = c.due;
    }
    expect(intervals[0]).toBe(3);
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
    expect(intervals[4]).toBeGreaterThan(60);
  });

  it('a mistake brings it back today and lowers the ease', () => {
    let c = introduce(0);
    c = grade(c, true, 1);
    const wrong = grade(c, false, c.due);
    expect(wrong.due).toBe(c.due);
    expect(wrong.interval).toBe(0);
    expect(wrong.ease).toBeCloseTo(c.ease - 0.2);
    expect(wrong.lapses).toBe(1);
    expect(isWeak(wrong)).toBe(true);
    // Then it restarts with short steps.
    expect(grade(wrong, true, c.due).interval).toBe(1);
  });

  it('never drops the ease below 1.3', () => {
    let c = introduce(0);
    for (let i = 0; i < 20; i++) c = grade(c, false, 0);
    expect(c.ease).toBe(1.3);
  });

  it('extra practice before the due day does not change the schedule', () => {
    const c = introduce(0);
    expect(grade(c, true, 0)).toEqual({ ...c, last: 0 });
  });

  it('caps intervals at a year', () => {
    let c = introduce(0);
    let day = 1;
    for (let i = 0; i < 30; i++) {
      c = grade(c, true, day);
      day = c.due;
    }
    expect(c.interval).toBe(365);
  });
});
