import { describe, expect, it } from 'vitest';
import { dayNumber } from './dates.ts';
import {
  answerReview,
  completeUnit,
  dueItems,
  emptyProgress,
  finishLesson,
  finishReview,
  stats,
  wordItem,
} from './progress.ts';

const D1 = '2026-12-21';
const D2 = '2026-12-22';

describe('progress', () => {
  it('a finished lesson adds XP, logs the day and introduces items', () => {
    const p = finishLesson(
      emptyProgress(D1),
      { lessonId: 'a1-01-l1', xp: 15, accuracy: 100, items: [{ id: wordItem('zdravo'), how: 'recalled' }] },
      D1,
    );
    const s = stats(p, D1);
    expect(s.xp).toBe(15);
    expect(s.streak).toBe(1);
    expect(s.itemsMet).toBe(1);
    expect(s.lessonsDone).toBe(1);
    expect(dueItems(p, D1)).toEqual([]);
    expect(dueItems(p, D2)).toEqual(['w:zdravo']);
  });

  it('an item missed in the lesson is due for review the same day', () => {
    const p = finishLesson(
      emptyProgress(D1),
      { lessonId: 'l', xp: 10, accuracy: 50, items: [{ id: 'w:ćao', how: 'missed' }] },
      D1,
    );
    expect(dueItems(p, D1)).toEqual(['w:ćao']);
  });

  it('repeating a lesson counts times and keeps the best accuracy', () => {
    let p = emptyProgress(D1);
    p = finishLesson(p, { lessonId: 'l', xp: 10, accuracy: 80, items: [] }, D1);
    p = finishLesson(p, { lessonId: 'l', xp: 5, accuracy: 60, items: [] }, D2);
    expect(p.lessons.l).toEqual({ first: D1, last: D2, times: 2, best: 80 });
  });

  it('review answers reschedule cards and count accuracy', () => {
    let p = finishLesson(emptyProgress(D1), { lessonId: 'l', xp: 10, accuracy: 100, items: [{ id: 'w:dan', how: 'recalled' }] }, D1);
    p = answerReview(p, [{ id: 'w:dan', how: 'recalled' }], true, D2);
    expect(p.cards['w:dan'].due).toBeGreaterThan(dayNumber(D2));
    p = answerReview(p, [{ id: 'w:dan', how: 'missed' }], false, D2);
    expect(dueItems(p, D2)).toEqual(['w:dan']);
    p = finishReview(p, 10, D2);
    const s = stats(p, D2);
    expect(s.reviewAccuracy).toBe(50);
    expect(s.streak).toBe(2);
  });

  it('completing a unit marks its lessons done and keeps existing cards', () => {
    let p = finishLesson(emptyProgress(D1), { lessonId: 'a', xp: 10, accuracy: 100, items: [{ id: 'w:dan', how: 'missed' }] }, D1);
    p = completeUnit(p, { unitId: 'a1-01', lessonIds: ['a', 'b'], itemIds: ['w:dan', 'w:noć'], testedOut: true }, D1);
    expect(Object.keys(p.lessons).sort()).toEqual(['a', 'b']);
    expect(p.units['a1-01'].testedOut).toBe(true);
    expect(p.cards['w:dan'].lapses).toBe(1); // untouched
    expect(p.cards['w:noć'].interval).toBeGreaterThanOrEqual(2); // tested out: longer first gap
  });

  it('a first round without mistakes or help is remembered, others leave no mark', () => {
    const r = { lessonId: 'l', xp: 10, accuracy: 100, items: [] };
    expect('aced' in finishLesson(emptyProgress(D1), r, D1).lessons.l).toBe(false);
    const p = finishLesson(emptyProgress(D1), { ...r, aced: true }, D1);
    expect(p.lessons.l).toMatchObject({ times: 1, aced: true });
    expect(finishLesson(p, r, D2).lessons.l).toMatchObject({ times: 2, aced: true });
  });
});
