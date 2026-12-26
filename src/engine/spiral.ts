// Grammar from earlier units, brought back: a sentence with one word to write from memory,
// or an exercise of the card's own lesson as it was (see content/spiral.ts).
import type { Course } from '../content/course.ts';
import { written } from '../content/names.ts';
import { GAP, type Exercise, type Lesson, type Unit } from '../content/schema.ts';
import { wordsAt, type LookBack } from '../content/spiral.ts';
import { sentenceWithMeaning } from '../content/texts.ts';

export interface Returning {
  back: LookBack;
  ex: Exercise;
  /** Where the sentence comes from. */
  unit: Unit;
  lesson: Lesson;
}

interface Index {
  lessons: Map<string, { unit: Unit; lesson: Lesson }>;
  byCard: Map<string, LookBack[]>;
  made: Map<LookBack, Returning>;
}
const cache = new WeakMap<Course, Index>();

function indexOf(course: Course): Index {
  let index = cache.get(course);
  if (!index) {
    const byCard = new Map<string, LookBack[]>();
    for (const backs of course.spiral.values()) for (const b of backs) if (b.card) byCard.set(b.card, [...(byCard.get(b.card) ?? []), b]);
    index = { lessons: new Map(course.units.flatMap((unit) => unit.lessons.map((lesson) => [lesson.id, { unit, lesson }] as const))), byCard, made: new Map() };
    cache.set(course, index);
  }
  return index;
}

/** The grammar that comes back in a lesson. */
export const returningIn = (course: Course, lessonId: string): Returning[] => (course.spiral.get(lessonId) ?? []).map((b) => build(course, b));

/** Sentences with words that no unit after their own uses again, for this unit. */
export const wordsReturning = (course: Course, unitId: string): Returning[] => (course.returns.get(unitId) ?? []).map((b) => build(course, b));

/** Every time a card comes back, wherever that is. */
export const returnsOf = (course: Course, card: string): Returning[] => (indexOf(course).byCard.get(card) ?? []).map((b) => build(course, b));

/** The lessons that have to be done before a card can be asked this way. */
export const returnLessons = (course: Course): Map<string, string[]> => new Map([...indexOf(course).byCard].map(([card, backs]) => [card, backs.map((b) => b.lesson)]));

function build(course: Course, back: LookBack): Returning {
  const { lessons, made } = indexOf(course);
  const known = made.get(back);
  if (known) return known;
  const from = lessons.get(back.lesson);
  const source = from?.lesson.exercises.find((e) => e.id === back.ex);
  if (!from || !source) throw new Error(`content/spiral.json or returns.json: there is no exercise ${back.lesson}/${back.ex}`);
  const result: Returning = { back, ...from, ex: back.gap === undefined ? (back.card ? { ...source, grammar: back.card } : source) : gap(source, back, back.gap) };
  made.set(back, result);
  return result;
}

function gap(source: Exercise, back: LookBack, at: number): Exercise {
  const [sentence, translation] = sentenceWithMeaning(source)!;
  const word = wordsAt(sentence)[at];
  const base = back.base && written(back.base);
  return {
    id: source.id,
    type: 'fill',
    reviewed: source.reviewed,
    ...(back.card && { grammar: back.card }),
    text: sentence.slice(0, word.at) + GAP + sentence.slice(word.at + word.text.length),
    translation,
    accepted: [word.text],
    instruction: base ? `Put “${base}” in the right form` : 'Type the missing word',
    hint: `Starts with “${word.text.slice(0, 1)}”, ${word.text.length} ${word.text.length === 1 ? 'letter' : 'letters'}`,
  };
}
