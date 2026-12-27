// What each lesson brings that is new, for somebody who takes the course in order. Used by the
// validator and the tests: no lesson may bring more than MAX_NEW (see pacing.ts).
import { glossaryUpTo, type Course } from '../src/content/course.ts';
import type { Lesson, Unit } from '../src/content/schema.ts';
import { MAX_NEW, pace } from '../src/engine/pacing.ts';
import { itemsIn, lessonSession, type SessionStep } from '../src/engine/session.ts';
import { emptyProgress, type Progress } from '../src/progress/progress.ts';

export interface Taught {
  unit: Unit;
  lesson: Lesson;
  /** The lesson as written, and as it is given to this learner. */
  plan: SessionStep[];
  steps: SessionStep[];
  fresh: string[];
  /** Before the lesson. */
  progress: Progress;
}

export function* newWordsByLesson(course: Course): Generator<Taught> {
  const progress = emptyProgress('2026-12-22');
  const card = { due: 0, interval: 1, ease: 2.5, reps: 1, lapses: 0, last: 0 };
  for (const unit of course.units) {
    const glossary = glossaryUpTo(course, unit.id);
    for (const lesson of unit.lessons) {
      const plan = lessonSession(course, unit, lesson).steps;
      const steps = pace(course, plan, progress, unit.id, (ex) => itemsIn(ex, glossary));
      yield { unit, lesson, plan, steps, fresh: [...new Set(steps.flatMap((s) => s.fresh ?? []))], progress };
      for (const id of plan.flatMap((s) => s.targets)) progress.cards[id] ??= card; // as finishing the lesson does, only faster
    }
  }
}

export const overfull = (course: Course, taught: Iterable<Taught> = newWordsByLesson(course)): string[] =>
  [...taught].filter((l) => l.fresh.length > MAX_NEW).map((l) => `${l.lesson.id}: ${l.fresh.length} new words, at most ${MAX_NEW} (${l.fresh.join(', ')}). Move some to a later lesson, or tell the conversation in two sittings ("## more").`);
