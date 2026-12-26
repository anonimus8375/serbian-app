import { describe, expect, it } from 'vitest';
import { BUILT_MAX, grade, introduce, isDue, isWeak, RECOGNISED_MAX } from './srs.ts';

describe('spaced repetition', () => {
  it('schedules a new card for tomorrow', () => {
    const c = introduce(100);
    expect(c.due).toBe(101);
    expect(isDue(c, 100)).toBe(false);
    expect(isDue(c, 101)).toBe(true);
  });

  it('brings a card missed in the lesson back today', () => {
    const c = introduce(100, { how: 'missed' });
    expect(isDue(c, 100)).toBe(true);
    expect(c.lapses).toBe(1);
  });

  it('grows the interval with each right answer', () => {
    let c = introduce(0);
    const intervals: number[] = [];
    let day = c.due;
    for (let i = 0; i < 5; i++) {
      c = grade(c, 'recalled', day);
      intervals.push(c.interval);
      day = c.due;
    }
    expect(intervals[0]).toBe(3);
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
    expect(intervals[4]).toBeGreaterThan(60);
  });

  it('a mistake brings it back today and lowers the ease', () => {
    let c = introduce(0);
    c = grade(c, 'recalled', 1);
    const wrong = grade(c, 'missed', c.due);
    expect(wrong.due).toBe(c.due);
    expect(wrong.interval).toBe(0);
    expect(wrong.ease).toBeCloseTo(c.ease - 0.2);
    expect(wrong.lapses).toBe(1);
    expect(isWeak(wrong)).toBe(true);
    // Then it restarts with short steps.
    expect(grade(wrong, 'recalled', c.due).interval).toBe(1);
  });

  it('never drops the ease below 1.3', () => {
    let c = introduce(0);
    for (let i = 0; i < 20; i++) c = grade(c, 'missed', i);
    expect(c.ease).toBe(1.3);
  });

  it('extra practice before the due day does not change the schedule', () => {
    const c = introduce(0);
    expect(grade(c, 'recalled', 0)).toEqual({ ...c, last: 0, made: 0 });
  });

  it('caps intervals at a year', () => {
    let c = introduce(0);
    let day = 1;
    for (let i = 0; i < 30; i++) {
      c = grade(c, 'recalled', day);
      day = c.due;
    }
    expect(c.interval).toBe(365);
  });

  const strong = { due: 100, interval: 40, ease: 2.5, reps: 5, lapses: 0, last: 60, made: 3 };

  it('picking an answer never buys a long rest', () => {
    let c = introduce(0);
    for (let i = 0; i < 10; i++) c = grade(c, 'recognised', c.due);
    expect(c.interval).toBe(RECOGNISED_MAX);
    for (let i = 0; i < 10; i++) c = grade(c, 'built', c.due);
    expect(c.interval).toBe(BUILT_MAX);
    c = grade(c, 'recalled', c.due);
    expect(c.interval).toBeGreaterThan(BUILT_MAX * 2);
  });

  it('what was earned by writing the word is kept when it is only recognised, but asked sooner', () => {
    const c = grade(strong, 'recognised', 100);
    expect(c.interval).toBe(40);
    expect(c.due).toBe(120);
    expect(grade(c, 'recalled', 120).interval).toBe(100);
  });

  it('a word looked up comes back tomorrow and earns nothing', () => {
    const c = grade(strong, 'helped', 100);
    expect(c.due).toBe(101);
    expect(c.interval).toBe(20);
    expect(c.lapses).toBe(0);
    expect(c.made).toBe(3);
    expect(grade(strong, 'helped', 99)).toEqual(strong); // not due yet: nothing changes
    expect(grade(strong, 'seen', 100)).toEqual(strong);
  });

  it('wrong twice on one day is one lapse', () => {
    const once = grade(strong, 'missed', 100);
    expect(grade(once, 'missed', 100)).toEqual(once);
    expect(grade(once, 'missed', 101).lapses).toBe(2);
  });

  it('a weak word is strong again once written on two different days', () => {
    let c = grade(strong, 'missed', 100);
    expect(isWeak(c)).toBe(true);
    c = grade(c, 'recalled', 100); // the same day proves nothing
    expect(c.made).toBe(0);
    c = grade(c, 'recalled', 101);
    c = grade(c, 'recognised', 104);
    expect(isWeak(c)).toBe(true);
    c = grade(c, 'recalled', 105);
    expect(isWeak(c)).toBe(false);
  });

  it('another form written keeps this one waiting as long as before, and earns nothing', () => {
    expect(grade(strong, 'related', 100)).toEqual({ ...strong, due: 140, last: 100 });
    expect(grade(strong, 'related', 99)).toEqual(strong);
    const weak = grade(strong, 'missed', 100);
    expect(grade(weak, 'related', 100)).toEqual(weak);
  });

  it('remembered late, the longer gap counts', () => {
    const c = { due: 10, interval: 7, ease: 2.5, reps: 3, lapses: 0, last: 3, made: 0 };
    expect(grade(c, 'recalled', 43).interval).toBe(100);
    expect(grade(c, 'recognised', 43).interval).toBe(RECOGNISED_MAX);
  });
});
