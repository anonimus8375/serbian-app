// Builds the list of exercises for a lesson, a unit review, a test-out or a review
// session, and says which spaced-repetition items each exercise grades.
import { glossaryUpTo, type Course } from '../content/course.ts';
import type { Exercise, ExerciseType, Lesson, Unit } from '../content/schema.ts';
import { serbianTexts, spokenLines } from '../content/texts.ts';
import { grammarItem, isWordItem, itemKey, wordItem, type Progress } from '../progress/progress.ts';
import { dayNumber } from '../progress/dates.ts';
import { isWeak, weakness } from '../progress/srs.ts';
import { glossKey, keysIn } from './gloss.ts';
import { pick, shuffle, type Rng } from './random.ts';

export interface SessionStep {
  /** Unique within the session (exercise ids repeat across lessons). */
  key: string;
  ex: Exercise;
  /** Lesson it comes from, if any (for reports). */
  lessonId?: string;
  unitId: string;
  /** Items graded by this step's answer. */
  targets: string[];
}

export type SessionKind = 'lesson' | 'unit-review' | 'test-out' | 'review' | 'weak' | 'listening';

export interface Session {
  kind: SessionKind;
  title: string;
  steps: SessionStep[];
  /** For lessons: the lesson being taken. */
  lesson?: Lesson;
  unit?: Unit;
}

/** Spaced-repetition items an exercise contains: its words and chunks, and its grammar card. */
export function itemsIn(ex: Exercise, glossary: Map<string, unknown>): string[] {
  const has = (k: string) => glossary.has(k);
  const words = serbianTexts(ex).flatMap((t) => keysIn(t, has));
  const ids = [...new Set(words)].map(wordItem);
  return ex.grammar ? [...ids, grammarItem(ex.grammar)] : ids;
}

const step = (ex: Exercise, unit: Unit, lesson: Lesson | undefined, targets: string[], n: number): SessionStep => ({
  key: `${lesson?.id ?? unit.id}/${ex.id}/${n}`,
  ex,
  lessonId: lesson?.id,
  unitId: unit.id,
  targets,
});

export function lessonSession(course: Course, unit: Unit, lesson: Lesson): Session {
  const glossary = glossaryUpTo(course, unit.id);
  return {
    kind: 'lesson',
    title: lesson.title,
    lesson,
    unit,
    steps: lesson.exercises.map((ex, i) => step(ex, unit, lesson, itemsIn(ex, glossary), i)),
  };
}

/** Exercises worth reusing outside their lesson (not the long conversation). */
const REUSABLE: ExerciseType[] = ['dialogue', 'tiles', 'type', 'listen', 'match', 'fill', 'aspect', 'choice'];

function pool(course: Course, units: Unit[]) {
  return units.flatMap((unit) => {
    const glossary = glossaryUpTo(course, unit.id);
    return unit.lessons.flatMap((lesson) =>
      lesson.exercises
        .filter((ex) => REUSABLE.includes(ex.type) && !(ex.type === 'choice' && ex.optionsLang === 'en'))
        .map((ex) => ({ ex, unit, lesson, items: itemsIn(ex, glossary) })),
    );
  });
}

/** The trophy: a mix of the whole unit, plus a few items from earlier units. */
export function unitReviewSession(course: Course, unit: Unit, rng: Rng = Math.random): Session {
  const index = course.units.indexOf(unit);
  const own = shuffle(pool(course, [unit]), rng).slice(0, 15);
  const earlier = shuffle(pool(course, course.units.slice(0, index)), rng).slice(0, 3);
  const finale = unit.lessons.flatMap((l) => l.exercises.filter((e) => e.type === 'roleplay').map((ex) => ({ ex, lesson: l })));
  const steps = [...shuffle([...own, ...earlier], rng)].map((p, i) => step(p.ex, p.unit, p.lesson, p.items, i));
  if (finale.length) {
    const f = pick(finale, rng);
    steps.push(step(f.ex, unit, f.lesson, itemsIn(f.ex, glossaryUpTo(course, unit.id)), steps.length));
  }
  return { kind: 'unit-review', title: `${unit.title} · Unit review`, unit, steps };
}

/** Jump ahead: a test over every unit up to and including this one. */
export function testOutSession(course: Course, unit: Unit, rng: Rng = Math.random): Session {
  const index = course.units.indexOf(unit);
  const all = shuffle(pool(course, course.units.slice(0, index + 1)), rng).slice(0, 20);
  return {
    kind: 'test-out',
    title: `Jump to ${unit.title}`,
    unit,
    steps: all.map((p, i) => step(p.ex, p.unit, p.lesson, p.items, i)),
  };
}

/** Pass mark for unit reviews and test-outs: right at the first attempt. */
export const PASS_ACCURACY = 80;

// ---------- Review sessions ----------

const REVIEW_SIZE = 12;

/** A quick flashcard for a word with no exercise left to reuse. */
function flashcard(course: Course, key: string, n: number, rng: Rng): Exercise {
  const meaning = course.glossary.get(key)!.en;
  const others = shuffle(
    [...course.glossary].filter(([k, g]) => k !== key && g.en !== meaning),
    rng,
  ).slice(0, 3);
  if (n % 2 === 0 || others.length < 2) {
    const options = shuffle([meaning, ...others.map(([, g]) => g.en)], rng);
    return {
      id: `card-${n}`,
      type: 'choice',
      reviewed: true,
      instruction: 'What does it mean?',
      question: key,
      optionsLang: 'en',
      options,
      correct: options.indexOf(meaning),
    };
  }
  return {
    id: `card-${n}`,
    type: 'listen',
    reviewed: true,
    text: key,
    translation: meaning,
    answer: 'pick',
    options: shuffle([key, ...others.map(([k]) => k)], rng),
  };
}

/**
 * Review: due items first (or weak ones), each practised with a real exercise from
 * a lesson already done when possible, otherwise with a flashcard.
 */
export function reviewSession(
  course: Course,
  progress: Progress,
  today: string,
  mode: 'review' | 'weak',
  rng: Rng = Math.random,
): Session {
  const t = dayNumber(today);
  const cards = Object.entries(progress.cards);
  let items: string[];
  if (mode === 'weak') {
    items = cards.filter(([, c]) => isWeak(c)).sort(([, a], [, b]) => weakness(a) - weakness(b)).map(([id]) => id);
  } else {
    const due = cards.filter(([, c]) => c.due <= t).sort(([, a], [, b]) => a.due - b.due);
    // Nothing due: practise anyway, starting with what is due soonest.
    items = (due.length ? due : [...cards].sort(([, a], [, b]) => a.due - b.due)).map(([id]) => id);
  }
  items = items.slice(0, REVIEW_SIZE);

  const done = course.units.filter((u) => u.lessons.some((l) => progress.lessons[l.id]));
  const candidates = pool(course, done).filter((p) => progress.lessons[p.lesson.id]);
  const used = new Set<Exercise>();
  const steps: SessionStep[] = [];
  items.forEach((item, n) => {
    const options = candidates.filter((c) => c.items.includes(item) && !used.has(c.ex));
    if (options.length) {
      const c = pick(options, rng);
      used.add(c.ex);
      steps.push(step(c.ex, c.unit, c.lesson, [item], n));
    } else if (isWordItem(item) && course.glossary.has(itemKey(item))) {
      const unit = course.units.find((u) => u.id === course.glossary.get(itemKey(item))!.unit)!;
      steps.push(step(flashcard(course, itemKey(item), n, rng), unit, undefined, [item], n));
    }
  });
  return { kind: mode, title: mode === 'weak' ? 'Weak items' : 'Review', steps: shuffle(steps, rng) };
}

/** Listening practice: sentences from lessons already done, typed or picked by ear. */
export function listeningSession(course: Course, progress: Progress, rng: Rng = Math.random): Session {
  const lines = course.units.flatMap((unit) => {
    const glossary = glossaryUpTo(course, unit.id);
    return unit.lessons
      .filter((l) => progress.lessons[l.id])
      .flatMap((lesson) =>
        lesson.exercises.flatMap((ex) =>
          spokenLines(ex)
            .filter((l) => l.speaker && l.speaker !== 'you')
            .map((l) => ({ unit, lesson, text: l.text, items: [...new Set(keysIn(l.text, (k) => glossary.has(k)))].map(wordItem) })),
        ),
      );
  });
  const unique = [...new Map(lines.map((l) => [glossKey(l.text), l])).values()];
  const chosen = shuffle(unique, rng).slice(0, 10);
  const steps = chosen.map((l, n): SessionStep => {
    const others = shuffle(unique.filter((u) => u !== l), rng).slice(0, 2).map((u) => u.text);
    const typeIt = n % 2 === 1 || others.length < 2;
    const ex: Exercise = {
      id: `listen-${n}`,
      type: 'listen',
      reviewed: true,
      text: l.text,
      translation: '',
      answer: typeIt ? 'type' : 'pick',
      options: typeIt ? undefined : shuffle([l.text, ...others], rng),
    };
    return step(ex, l.unit, l.lesson, l.items, n);
  });
  return { kind: 'listening', title: 'Listening', steps };
}

// ---------- XP ----------

export function sessionXp(kind: SessionKind, opts: { perfect: boolean; repeat?: boolean }): number {
  const bonus = opts.perfect ? 5 : 0;
  switch (kind) {
    case 'lesson':
      return (opts.repeat ? 5 : 10) + bonus;
    case 'unit-review':
      return 15 + bonus;
    case 'test-out':
      return 20;
    default:
      return 10 + bonus;
  }
}
