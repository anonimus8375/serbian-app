// Every round of every word lesson has whole sentences to translate, and nothing malformed.
import { describe, expect, it } from 'vitest';
import { seeded } from '../src/engine/random.ts';
import { goldRounds, isTranslation, sentenceOf, TRANSLATIONS } from '../src/engine/rounds.ts';
import { roundSession } from '../src/engine/session.ts';
import { emptyProgress } from '../src/progress/progress.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { D, problems, progressAt } from './round-helpers.ts';

const course = loadCourseFromDisk();

describe('rounds of word lessons', () => {
  it('every round has whole sentences to translate', () => {
    const bad: string[] = [];
    const few = new Set<string>(); // greetings, yes and no, numbers: hardly any sentences
    for (const [u, unit] of course.units.entries()) {
      for (const lesson of unit.lessons.filter((l) => l.kind === 'parts')) {
        for (let round = 1; round <= goldRounds(lesson); round++) {
          const s = roundSession(course, unit, lesson, progressAt(lesson.id, round - 1, emptyProgress(D)), D, seeded(u * 10 + round));
          const own = s.steps.filter((st) => !st.recycled && !st.recall && isTranslation(st.ex));
          bad.push(...s.steps.flatMap(problems).map((p) => `${lesson.id} round ${round}: ${p}`));
          const different = new Set(own.map((st) => sentenceOf(st.ex))).size;
          if (!different) bad.push(`${lesson.id} round ${round}: nothing to translate (${lesson.title})`);
          if (different < TRANSLATIONS) few.add(lesson.id);
        }
      }
    }
    expect(bad).toEqual([]);
    expect(few.size, [...few].join(' ')).toBeLessThanOrEqual(12);
  }, 60_000);
});
