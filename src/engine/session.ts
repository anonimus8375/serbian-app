// Builds the list of exercises for a lesson, a unit review, a test-out or a review
// session, and says which spaced-repetition items each exercise grades.
import { taughtUpTo, type Course } from '../content/course.ts';
import type { Exercise, ExerciseType, GrammarCard, Lesson, Unit } from '../content/schema.ts';
import { written } from '../content/names.ts';
import { spokenLines, taughtTexts } from '../content/texts.ts';
import { grammarItem, isWordItem, itemKey, wordItem, type Progress } from '../progress/progress.ts';
import { dayNumber } from '../progress/dates.ts';
import { isWeak, weakness } from '../progress/srs.ts';
import { sharpen } from './challenge.ts';
import { glossKey, keysIn } from './gloss.ts';
import { wordIndex } from './nearmiss.ts';
import { pace } from './pacing.ts';
import { pick, shuffle, type Rng } from './random.ts';
import {
  goldRounds,
  harder,
  isTranslation,
  lessonWords,
  requiredRounds,
  sentenceOf,
  toTranslate,
  TRANSLATIONS,
  withTranslations,
  wordExercise,
  type WordTask,
} from './rounds.ts';
import { shortMeaning } from './meaning.ts';

export interface SessionStep {
  /** Unique within the session (exercise ids repeat across lessons). */
  key: string;
  ex: Exercise;
  /** Lesson it comes from, if any (for reports). */
  lessonId?: string;
  unitId: string;
  /** Items graded by this step's answer. */
  targets: string[];
  /** Brought back from an earlier lesson to practise known words again. */
  recycled?: boolean;
  /** A single word asked from memory: tapping it must not show the answer. */
  recall?: boolean;
  /** New words shown on a card, with their meaning, before they are used. Not scored. */
  meet?: boolean;
  /** Words highlighted here: new on this card, or used in a sentence for the first time. */
  fresh?: string[];
  /** A sentence already taken, to write in Serbian from memory: no tap hints before answering. */
  closed?: boolean;
  /** A Cyrillic text (Ćirilica module): how it reads in Latin, shown after the answer. */
  cyrillic?: { reading?: string; handwritten: boolean };
}

export type SessionKind = 'lesson' | 'unit-review' | 'test-out' | 'checkpoint' | 'review' | 'weak' | 'listening' | 'cyrillic';

export interface Session {
  kind: SessionKind;
  title: string;
  steps: SessionStep[];
  /** For lessons: the lesson being taken. */
  lesson?: Lesson;
  /** For lessons: which round this is, from 1 (see rounds.ts). */
  round?: number;
  unit?: Unit;
  /** Ćirilica module: the lesson id under which it is saved, and its opening card. */
  cyrillicId?: string;
  intro?: GrammarCard;
}

/** Spaced-repetition items an exercise contains: its words and chunks, and its grammar card. */
export function itemsIn(ex: Exercise, glossary: { has(key: string): boolean }): string[] {
  const has = (k: string) => glossary.has(k);
  const words = taughtTexts(ex).flatMap((t) => keysIn(t, has));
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

/** Exercises from earlier lessons mixed into each lesson, like Duolingo does. */
export const RECYCLED_PER_LESSON = 3;

/** The session for the next round of a lesson. */
export function roundSession(course: Course, unit: Unit, lesson: Lesson, progress: Progress, today: string, rng: Rng = Math.random): Session {
  const round = Math.min(goldRounds(lesson), (progress.lessons[lesson.id]?.times ?? 0) + 1);
  let session: Session;
  if (lesson.kind === 'parts' && round > 1) {
    session = recallSession(course, unit, lesson, progress, today, round, rng);
    for (const s of session.steps) if (!s.recall && isTranslation(s.ex) && s.ex.direction === 'to-sr') s.closed = true;
  } else {
    const exercises = lesson.kind === 'parts' ? withTranslations(lesson.exercises, unit, rng) : lesson.exercises;
    session = { ...lessonSession(course, unit, { ...lesson, exercises }, progress, today, rng), lesson, round };
    const glossary = taughtUpTo(course, unit.id);
    session.steps = pace(course, session.steps, progress, unit.id, (ex) => itemsIn(ex, glossary));
  }
  return challenging(course, session, rng, progress);
}

/** Gives every exercise of a session wrong answers worth thinking about (see challenge.ts). */
function challenging(course: Course, session: Session, rng: Rng, progress?: Progress): Session {
  const met = new Set<string>();
  const steps = session.steps.map((s): SessionStep => {
    s.fresh?.forEach((k) => met.add(k));
    if (s.meet) return s;
    const known = (k: string) => !progress || met.has(k) || !!progress.cards[wordItem(k)] || (course.glossary.get(k)?.unit ?? 'z') < s.unitId;
    const ex = sharpen(s.ex, { course, unit: s.unitId, rng, known, round: session.round, gentle: !!s.fresh?.length, sentences: heardIn(course, s.unitId) });
    return ex === s.ex ? s : { ...s, ex };
  });
  return { ...session, steps };
}

const heardCache = new WeakMap<Course, Map<string, string[]>>();

/** The listening sentences of a unit: wrong answers for each other. */
function heardIn(course: Course, unitId: string): string[] {
  let units = heardCache.get(course);
  if (!units) heardCache.set(course, (units = new Map()));
  let list = units.get(unitId);
  if (!list) {
    const unit = course.units.find((u) => u.id === unitId);
    list = [...new Set(unit?.lessons.flatMap((l) => l.exercises.flatMap((e) => (e.type === 'listen' ? [e.text] : []))) ?? [])];
    units.set(unitId, list);
  }
  return list;
}

/** Words asked one by one in a recall round; the rest of the lesson's words go into the pairs. */
const RECALL_WORDS = 4;
/** Sentences in a recall round: TRANSLATIONS to translate whole, the others heard, completed or answered. */
const RECALL_SENTENCES = 5;
/** A recall round is topped up with earlier words and more sentences to about this size. */
const RECALL_SIZE = 12;
/** Words longest overdue, asked by themselves: some only ever stand in a matching pair, so no sentence brings them back. */
const OVERDUE_WORDS = 2;

/**
 * Round 2 and 3 of a word lesson. Every word of the lesson is asked from memory; whole
 * sentences are translated; others come back in a harder form, together with words due
 * from earlier lessons.
 */
function recallSession(course: Course, unit: Unit, lesson: Lesson, progress: Progress, today: string, round: number, rng: Rng): Session {
  const glossary = taughtUpTo(course, unit.id);
  const has = (k: string) => glossary.has(k);
  const gold = round > requiredRounds(lesson);
  const reps = (k: string) => progress.cards[wordItem(k)]?.reps ?? 0;
  // The least known words first; words of several forms (šuma, šumu) keep their turn.
  const words = shuffle(lessonWords(course, unit, lesson), rng).sort((a, b) => reps(a) - reps(b));
  const wanted = new Set(words);
  let n = 0;
  const key = (id: string) => `${lesson.id}/round${round}/${id}/${n++}`;

  const tasks: WordTask[] = gold ? ['type'] : ['pick', 'type', 'meaning'];
  // Words of the unit's other lessons already taken, the least known first.
  const met = unit.lessons
    .filter((l) => l.id !== lesson.id && progress.lessons[l.id])
    .flatMap((l) => lessonWords(course, unit, l))
    .sort((a, b) => reps(a) - reps(b));
  const wordCount = gold ? RECALL_WORDS + 2 : RECALL_WORDS;
  const asked = [...words, ...met].slice(0, wordCount);
  const wordSteps = asked.map((k, i): SessionStep => {
    const ex = wordExercise(course, k, tasks[i % tasks.length], i, rng);
    return { key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: [wordItem(k)], recall: true };
  });

  const own = unitPool(course, unit).filter((p) => p.lesson.id === lesson.id && p.ex.type !== 'match');
  const earlierSteps = recycle(course, lesson, progress, dayNumber(today), rng);
  const overdue = overdueWords(progress, dayNumber(today), has)
    .filter((k) => !wanted.has(k) && !asked.includes(k) && !earlierSteps.some((s) => s.targets.includes(wordItem(k))))
    .slice(0, OVERDUE_WORDS);
  const overdueSteps = overdue.map((k, i): SessionStep => {
    const ex = wordExercise(course, k, i % 2 ? 'meaning' : 'pick', asked.length + i, rng);
    return { key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: [wordItem(k)], recall: true, recycled: true };
  });
  const sentences = Math.max(RECALL_SENTENCES, RECALL_SIZE - 1 - asked.length - earlierSteps.length - overdueSteps.length);
  const weight = (id: string) => (wanted.has(itemKey(id)) ? 3 : 1);
  const asStep = (ex: Exercise, items: string[]): SessionStep => ({ key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: items });
  // Whole sentences first, each one once: into Serbian, then into English, then listening ones made into translations.
  const usedSentences = new Set<string | undefined>();
  const translations: SessionStep[] = [];
  const translate = (entries: readonly PoolEntry[], upTo: number) => {
    for (const p of cover(entries, entries.length, weight, rng)) {
      if (translations.length >= upTo) return;
      const ex = isTranslation(p.ex) ? p.ex : toTranslate(p.ex, unit, rng);
      if (!ex || usedSentences.has(sentenceOf(p.ex))) continue;
      usedSentences.add(sentenceOf(p.ex));
      translations.push(asStep(ex, p.items));
    }
  };
  const toSerbian = own.filter((p) => isTranslation(p.ex) && p.ex.direction === 'to-sr');
  translate(toSerbian, TRANSLATIONS - 1);
  translate(own.filter((p) => isTranslation(p.ex) && p.ex.direction === 'to-en'), TRANSLATIONS);
  translate(toSerbian, TRANSLATIONS);
  translate(own, TRANSLATIONS);
  const others = own.filter((p) => !usedSentences.has(sentenceOf(p.ex)) || !sentenceOf(p.ex));
  const chosen = cover(others, sentences - translations.length, weight, rng);
  // A short lesson runs out: a translated sentence may come back, heard or with a gap.
  const again = own.filter((p) => !chosen.includes(p) && !translations.some((t) => t.ex === p.ex));
  chosen.push(...cover(again, sentences - translations.length - chosen.length, weight, rng));
  const otherSteps = chosen.map((p) => asStep(harder(p.ex, wanted, has, rng), p.items));
  const sentenceSteps = translations.flatMap((t, i) => [t, ...otherSteps.slice(i, i + 1)]).concat(otherSteps.slice(translations.length));

  // A translation from an earlier lesson stays one; the rest gets harder.
  const harderEarlier = earlierSteps.map((s): SessionStep => {
    const ex = isTranslation(s.ex) ? s.ex : harder(s.ex, new Set(s.targets.filter(isWordItem).map(itemKey)), has, rng);
    return { ...s, key: key(s.key), ex };
  });
  const earlier = [...harderEarlier.slice(0, 1), ...overdueSteps, ...harderEarlier.slice(1)];

  // Pairs: the lesson's other words, topped up with the unit's words met so far.
  const pairSteps: SessionStep[] = [];
  let left = words.slice(asked.length);
  const extra = met.filter((k) => !asked.includes(k)).slice(0, 12);
  do {
    const pairs: [string, string][] = [];
    const add = (k: string) => {
      const meaning = shortMeaning(course.glossary.get(k)!.en);
      if (pairs.length < 6 && !pairs.some(([w, m]) => w === k || m === meaning)) pairs.push([written(k), meaning]);
      else return false;
      return true;
    };
    left = left.filter((k) => !add(k));
    for (const k of [...shuffle(extra, rng), ...asked]) add(k);
    if (pairs.length < 3) break;
    const ex: Exercise = { id: `pairs-${pairSteps.length}`, type: 'match', reviewed: true, pairs };
    pairSteps.push({ key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: pairs.map(([k]) => wordItem(glossKey(k))), recall: true });
  } while (left.length && pairSteps.length < 4);

  // Pairs warm up; then words and sentences take turns, with the earlier material in between.
  const steps: SessionStep[] = [...pairSteps.slice(0, 1)];
  const rest = [wordSteps, sentenceSteps, earlier, pairSteps.slice(1)].map((s) => [...s]);
  for (let turn = 0; rest.some((s) => s.length); turn++) {
    for (const [i, list] of rest.entries()) if (list.length && (i !== 2 || turn % 2 === 1 || !rest[0].length)) steps.push(list.shift()!);
  }
  return { kind: 'lesson', title: lesson.title, lesson, unit, steps, round };
}

function overdueWords(progress: Progress, t: number, has: (k: string) => boolean): string[] {
  return Object.entries(progress.cards)
    .filter(([id, c]) => isWordItem(id) && c.due <= t && has(itemKey(id)))
    .sort(([, a], [, b]) => a.due - b.due || a.reps - b.reps)
    .map(([id]) => itemKey(id));
}

/** Picks exercises that together bring back as many of the words that matter as possible. */
function cover(entries: readonly PoolEntry[], count: number, weight: (id: string) => number, rng: Rng): PoolEntry[] {
  const left = shuffle(entries, rng);
  const seen = new Set<string>();
  const out: PoolEntry[] = [];
  while (out.length < count && left.length) {
    let best = 0;
    let bestScore = -1;
    left.forEach((e, i) => {
      const score = e.items.reduce((sum, id) => sum + (seen.has(id) ? 0 : weight(id)), 0);
      if (score > bestScore) [best, bestScore] = [i, score];
    });
    const [chosen] = left.splice(best, 1);
    chosen.items.forEach((id) => seen.add(id));
    out.push(chosen);
  }
  return out;
}

/**
 * A lesson: its own exercises in order, plus a few from lessons already done, chosen
 * for words that are due, weak or least recently practised. So words keep coming
 * back inside lessons too, not only in the Review tab.
 */
export function lessonSession(
  course: Course,
  unit: Unit,
  lesson: Lesson,
  progress?: Progress,
  today?: string,
  rng: Rng = Math.random,
): Session {
  const glossary = taughtUpTo(course, unit.id);
  const steps = lesson.exercises.map((ex, i) => step(ex, unit, lesson, itemsIn(ex, glossary), i));
  if (progress && today) {
    const recycled = recycle(course, lesson, progress, dayNumber(today), rng);
    // Spread them out: after the opening, in the middle, near the end.
    const at = [2, Math.floor(steps.length / 2) + 1, steps.length].slice(0, recycled.length).reverse();
    recycled.forEach((r, i) => steps.splice(Math.min(at[i] ?? steps.length, steps.length), 0, r));
  }
  return { kind: 'lesson', title: lesson.title, lesson, unit, steps };
}

function recycle(course: Course, lesson: Lesson, progress: Progress, t: number, rng: Rng): SessionStep[] {
  const urgency = (id: string) => {
    const c = progress.cards[id];
    if (!c) return -Infinity;
    if (c.due <= t) return 100 + (t - c.due); // due now: most urgent
    return 50 - Math.min(49, c.due - t) - Math.min(10, c.reps); // soon due or rarely seen
  };
  const candidates = pool(course, startedUnits(course, progress))
    .filter((p) => p.lesson.id !== lesson.id && progress.lessons[p.lesson.id] && p.ex.type !== 'match')
    .map((p) => {
      const known = p.items.filter((id) => progress.cards[id]);
      return { ...p, known, score: Math.max(...known.map(urgency)) + rng() };
    })
    .filter((p) => p.known.length > 0)
    .sort((a, b) => b.score - a.score);
  const chosen: typeof candidates = [];
  const covered = new Set<string>();
  for (const c of candidates) {
    if (chosen.length >= RECYCLED_PER_LESSON) break;
    if (c.known.every((id) => covered.has(id))) continue; // brings nothing new back
    chosen.push(c);
    c.known.forEach((id) => covered.add(id));
  }
  return chosen.map((c, i) => ({ ...step(c.ex, c.unit, c.lesson, c.known, 100 + i), recycled: true }));
}

/** Exercises worth reusing outside their lesson (not the long conversation). */
const REUSABLE: ExerciseType[] = ['dialogue', 'tiles', 'type', 'listen', 'match', 'fill', 'aspect', 'choice'];
const isReusable = (ex: Exercise) => REUSABLE.includes(ex.type) && !(ex.type === 'choice' && ex.optionsLang === 'en');

interface PoolEntry {
  readonly ex: Exercise;
  readonly unit: Unit;
  readonly lesson: Lesson;
  readonly items: string[];
}

/** Finding the words of every exercise is slow and the course never changes: do it once per unit. */
const poolCache = new WeakMap<Course, Map<Unit, readonly PoolEntry[]>>();

function unitPool(course: Course, unit: Unit): readonly PoolEntry[] {
  let units = poolCache.get(course);
  if (!units) poolCache.set(course, (units = new Map()));
  let entries = units.get(unit);
  if (!entries) {
    const glossary = taughtUpTo(course, unit.id);
    entries = unit.lessons.flatMap((lesson) =>
      lesson.exercises
        .filter(isReusable)
        .map((ex) => ({ ex, unit, lesson, items: itemsIn(ex, glossary) })),
    );
    units.set(unit, entries);
  }
  return entries;
}

function pool(course: Course, units: Unit[]): PoolEntry[] {
  return units.flatMap((unit) => unitPool(course, unit));
}

/** Units with at least one lesson done. */
const startedUnits = (course: Course, progress: Progress): Unit[] =>
  course.units.filter((u) => u.lessons.some((l) => progress.lessons[l.id]));

/**
 * Gets ready, one small piece per call, what the first lesson or review will need: all at once
 * it would hold up a phone for a second or two late in the course. False when all is ready.
 */
export function prepareNext(course: Course, progress: Progress): boolean {
  if (!prepared.has(course)) {
    wordIndex(course);
    prepared.add(course);
    return true;
  }
  const unit = startedUnits(course, progress).find((u) => !poolCache.get(course)?.has(u));
  if (unit) unitPool(course, unit);
  return !!unit;
}
const prepared = new WeakSet<Course>();

/** The trophy: a mix of the whole unit, plus a few items from earlier units. */
export function unitReviewSession(course: Course, unit: Unit, rng: Rng = Math.random, progress?: Progress): Session {
  const index = course.units.indexOf(unit);
  // Words got wrong or seldom practised weigh more, so the review goes where it is needed.
  const weight = (id: string) => {
    const c = progress?.cards[id];
    return !c ? 1 : 1 + (isWeak(c) ? 2 : 0) + (c.reps < 3 ? 1 : 0);
  };
  const own = cover(pool(course, [unit]), 15, weight, rng);
  const earlier = shuffle(pool(course, course.units.slice(0, index)), rng).slice(0, 3);
  const finale = unit.lessons.flatMap((l) => l.exercises.filter((e) => e.type === 'roleplay').map((ex) => ({ ex, lesson: l })));
  const steps = [...shuffle([...own, ...earlier], rng)].map((p, i) => step(p.ex, p.unit, p.lesson, p.items, i));
  if (finale.length) {
    const f = pick(finale, rng);
    steps.push(step(f.ex, unit, f.lesson, itemsIn(f.ex, taughtUpTo(course, unit.id)), steps.length));
  }
  return challenging(course, { kind: 'unit-review', title: `${unit.title} · Unit review`, unit, steps }, rng, progress);
}

/** Jump ahead: a test over every unit up to and including this one. */
export function testOutSession(course: Course, unit: Unit, rng: Rng = Math.random): Session {
  const index = course.units.indexOf(unit);
  const all = shuffle(pool(course, course.units.slice(0, index + 1)), rng).slice(0, 20);
  const steps = all.map((p, i) => step(p.ex, p.unit, p.lesson, p.items, i));
  return challenging(course, { kind: 'test-out', title: `Jump to ${unit.title}`, unit, steps }, rng);
}

/** End of a section: the story with its questions, then a test over the section. */
export function checkpointSession(course: Course, unit: Unit, rng: Rng = Math.random): Session {
  const glossary = taughtUpTo(course, unit.id);
  const story = (unit.checkpoint?.exercises ?? []).map((ex, i) => ({
    ...step(ex, unit, undefined, itemsIn(ex, glossary), i),
    key: `${unit.id}-checkpoint/${ex.id}/${i}`,
  }));
  const sectionUnits = course.units.filter((u) => u.level === unit.level && u.section === unit.section);
  const test = shuffle(pool(course, sectionUnits), rng)
    .slice(0, 12)
    .map((p, i) => step(p.ex, p.unit, p.lesson, p.items, 200 + i));
  return challenging(course, { kind: 'checkpoint', title: unit.checkpoint?.title ?? 'Checkpoint', unit, steps: [...story, ...test] }, rng);
}

/** Pass mark for unit reviews and test-outs: right at the first attempt. */
export const PASS_ACCURACY = 80;

// ---------- Review sessions ----------

/** Grammar pattern → the lessons with an exercise that can bring it back. */
const grammarCache = new WeakMap<Course, Map<string, string[]>>();

function grammarLessons(course: Course): Map<string, string[]> {
  let map = grammarCache.get(course);
  if (!map) {
    grammarCache.set(course, (map = new Map()));
    for (const unit of course.units)
      for (const lesson of unit.lessons)
        for (const ex of lesson.exercises)
          if (ex.grammar && isReusable(ex)) map.set(ex.grammar, [...(map.get(ex.grammar) ?? []), lesson.id]);
  }
  return map;
}

/**
 * Can an item come up in a review? Not a word since taken out of the course, nor a pattern that no
 * lesson done so far has an exercise for: those would stay due for ever and take the place of others.
 */
export function reviewable(course: Course, progress: Progress): (id: string) => boolean {
  const lessons = grammarLessons(course);
  return (id) =>
    isWordItem(id) ? course.glossary.has(itemKey(id)) : (lessons.get(itemKey(id)) ?? []).some((l) => progress.lessons[l]);
}

const REVIEW_SIZE = 12;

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
  const can = reviewable(course, progress);
  const cards = Object.entries(progress.cards).filter(([id]) => can(id));
  let items: string[];
  if (mode === 'weak') {
    items = cards.filter(([, c]) => isWeak(c)).sort(([, a], [, b]) => weakness(a) - weakness(b)).map(([id]) => id);
  } else {
    const due = cards.filter(([, c]) => c.due <= t).sort(([, a], [, b]) => a.due - b.due);
    // Nothing due: practise anyway, starting with what is due soonest.
    items = (due.length ? due : [...cards].sort(([, a], [, b]) => a.due - b.due)).map(([id]) => id);
  }
  items = items.slice(0, REVIEW_SIZE);

  const candidates = pool(course, startedUnits(course, progress)).filter((p) => progress.lessons[p.lesson.id]);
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
      const task = (['pick', 'type', 'meaning'] as const)[n % 3];
      steps.push({ ...step(wordExercise(course, itemKey(item), task, n, rng), unit, undefined, [item], n), recall: true });
    }
  });
  return challenging(course, { kind: mode, title: mode === 'weak' ? 'Weak items' : 'Review', steps: shuffle(steps, rng) }, rng, progress);
}

/** Listening practice: sentences from lessons already done, typed or picked by ear. */
export function listeningSession(course: Course, progress: Progress, rng: Rng = Math.random): Session {
  const lines = startedUnits(course, progress).flatMap((unit) => {
    const glossary = taughtUpTo(course, unit.id);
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
  return challenging(course, { kind: 'listening', title: 'Listening', steps }, rng, progress);
}

// ---------- XP ----------

export function sessionXp(kind: SessionKind, opts: { perfect: boolean; repeat?: boolean }): number {
  const bonus = opts.perfect ? 5 : 0;
  switch (kind) {
    case 'lesson':
    case 'cyrillic':
      return (opts.repeat ? 5 : 10) + bonus;
    case 'unit-review':
      return 15 + bonus;
    case 'test-out':
    case 'checkpoint':
      return 20;
    default:
      return 10 + bonus;
  }
}
