// Two rules every lesson keeps, checked by the validator and the tests:
// a question always has Serbian to read or hear, and a lesson has one dialogue at most.
import type { Course } from '../src/content/course.ts';
import type { Exercise } from '../src/content/schema.ts';
import { questionParts } from '../src/content/texts.ts';
import { keysIn } from '../src/engine/gloss.ts';
import { isTalk } from '../src/engine/session.ts';
import type { Taught } from './new-words.ts';

/** A conversation to listen to, a reply to choose or a conversation to take part in: one of them in a lesson. */
export const MAX_TALKS = 1;

/**
 * True for a question that can be answered without knowing any Serbian: neither what it starts from
 * nor its options hold a word the course teaches. Names of people do not count as Serbian.
 */
export function isEnglishOnly(ex: Exercise, has: (key: string) => boolean): boolean {
  if (ex.type !== 'choice') return false;
  const serbian = [questionParts(ex.question).sr ?? '', ...(ex.optionsLang === 'sr' ? ex.options : [])];
  return !serbian.some((text) => keysIn(text, has).length > 0);
}

const places = (course: Course) =>
  course.units.flatMap((u) => [
    ...u.lessons.map((l) => ({ id: l.id as string, exercises: l.exercises })),
    ...(u.checkpoint ? [{ id: `${u.id}-checkpoint`, exercises: u.checkpoint.exercises }] : []),
  ]);

export const englishOnly = (course: Course): string[] =>
  places(course).flatMap(({ id, exercises }) =>
    exercises
      .filter((ex) => isEnglishOnly(ex, (k) => course.glossary.has(k)))
      .map((ex) => `${id}/${ex.id}: "${ex.type === 'choice' ? ex.question : ''}" can be answered without any Serbian. Ask it in Serbian ("qs:"), give it Serbian options ("q:") or start it with the Serbian sentence it is about.`),
  );

const tooMany = (id: string, n: number) => (n > MAX_TALKS ? [`${id}: ${n} dialogues, at most ${MAX_TALKS} in a lesson. Turn the others into sentences to write, build or hear.`] : []);

/**
 * Lessons with more than one dialogue, as written and as they are given to the learner. A checkpoint
 * tells one story too; only the roleplay that is its test may follow (the last one of the course).
 */
export function dialogueBloat(course: Course, given: Iterable<Pick<Taught, 'lesson' | 'steps'>>): string[] {
  const talks = (list: readonly Exercise[]) => list.filter(isTalk).length;
  return [
    ...course.units.flatMap((u) => [
      ...u.lessons.flatMap((l) => tooMany(l.id, talks(l.exercises))),
      ...(u.checkpoint ? tooMany(`${u.id}-checkpoint`, talks(u.checkpoint.exercises.filter((e) => e.type !== 'roleplay'))) : []),
    ]),
    ...[...given].flatMap(({ lesson, steps }) => (talks(lesson.exercises) > MAX_TALKS ? [] : tooMany(`${lesson.id} in the app`, talks(steps.map((s) => s.ex))))),
  ];
}
