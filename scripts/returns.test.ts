// Words that no later unit uses: content/returns.json brings them back, in rounds and unit reviews.
import { describe, expect, it } from 'vitest';
import { wordsAt } from '../src/content/spiral.ts';
import { sentenceWithMeaning } from '../src/content/texts.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { seeded } from '../src/engine/random.ts';
import { roundSession, unitReviewSession } from '../src/engine/session.ts';
import { wordsReturning } from '../src/engine/spiral.ts';
import { emptyProgress, type Progress } from '../src/progress/progress.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { IN_REVIEW } from './returns-source.ts';

const course = loadCourseFromDisk();
const DAY = '2027-01-01';
const number = new Map(course.units.map((u, i) => [u.id as string, i]));

describe('words used nowhere later come back', () => {
  it('in a later unit, one word left out or a short sentence whole, with one right answer that passes', () => {
    const bad: string[] = [];
    for (const u of course.units)
      for (const r of wordsReturning(course, u.id)) {
        const at = `${u.id} ← ${r.lesson.id}/${r.ex.id}`;
        if (number.get(r.unit.id)! >= number.get(u.id)!) bad.push(`${at}: not from an earlier unit`);
        if (r.ex.type === 'fill' && !evaluate(r.ex, r.ex.accepted[0], course).correct) bad.push(`${at}: its answer is refused`);
        if (r.ex.type !== 'fill' && wordsAt(sentenceWithMeaning(r.ex)?.[0] ?? '').length > 6) bad.push(`${at}: too long`);
      }
    expect(bad).toEqual([]);
  });

  it('nearly all of them in a new sentence, the rest in one they had', () => {
    const written = [...course.practice.values()].flat().filter((p) => p.back);
    expect(written.length).toBeGreaterThan(700);
    expect([...course.returns.values()].flat().length).toBeLessThan(300);
    // At most two for a lesson: that is what a round has room for.
    expect([...course.practice].filter(([, list]) => list.filter((p) => p.back).length > 2).map(([id]) => id)).toEqual([]);
  });

  it('every one is asked in its unit: in a second round or in the review', () => {
    for (const id of ['a2-35', 'b1-30', 'b2-20', 'b2-44', 'b2-48']) {
      const unit = course.units[number.get(id)!];
      let progress: Progress = emptyProgress(DAY);
      for (const u of course.units.slice(0, number.get(id)! + 1)) for (const l of u.lessons) progress.lessons[l.id] = { times: u === unit ? 1 : 2, best: 90, first: DAY, last: DAY };
      const back = unit.lessons.flatMap((l) => (course.practice.get(l.id) ?? []).filter((p) => p.back).map((p) => `${l.id}/${p.id}/`));
      const wanted = [...wordsReturning(course, id).map((r) => `${r.lesson.id}/${r.ex.id}/`), ...back];
      const met = new Set<string>();
      for (const l of unit.lessons.filter((x) => x.kind === 'parts')) {
        const { steps } = roundSession(course, unit, l, progress, DAY, seeded(3));
        for (const s of steps.filter((x) => x.recycled || x.practice?.back)) {
          met.add(s.key);
          progress = { ...progress, cards: { ...progress.cards, ...Object.fromEntries(s.targets.map((t) => [t, { due: 99999, interval: 3, ease: 2.5, reps: 1, lapses: 0, last: 20000 }])) } };
        }
      }
      const review = unitReviewSession(course, unit, seeded(3), progress).steps.filter((s) => (s.recycled && !s.lookback) || s.practice?.back);
      expect(review.length).toBeGreaterThanOrEqual(Math.min(IN_REVIEW, wanted.length));
      const asked = [...met, ...review.map((s) => s.key)];
      expect(wanted.filter((w) => !asked.some((k) => k.startsWith(w)))).toEqual([]);
    }
  });
});
