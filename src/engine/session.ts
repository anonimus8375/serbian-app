// Builds the list of exercises for a lesson, a unit review, a test-out or a review
// session, and says which spaced-repetition items each exercise grades.
import { taughtUpTo, type Course } from '../content/course.ts';
import type { Exercise, ExerciseType, GrammarCard, Lesson, PassageEx, Unit } from '../content/schema.ts';
import { written } from '../content/names.ts';
import { practiceExercise, type PracticeItem } from '../content/practice.ts';
import { questionParts, sentenceWithMeaning, spokenLines, taughtTexts } from '../content/texts.ts';
import { grammarItem, isWordItem, itemKey, wordItem, type Progress } from '../progress/progress.ts';
import { dayNumber } from '../progress/dates.ts';
import { isWeak, retrievability, weakness, type Card } from '../progress/srs.ts';
import { sharpen } from './challenge.ts';
import { readingsOf } from './forms.ts';
import { glossKey, keysIn } from './gloss.ts';
import { wordIndex } from './nearmiss.ts';
import { newWordTest, pace } from './pacing.ts';
import { practiceWords } from './practice.ts';
import { pick, shuffle, type Rng } from './random.ts';
import {
  gapped,
  goldRounds,
  harder,
  isTranslation,
  lessonWords,
  quickRound,
  replied,
  requiredRounds,
  sentenceOf,
  toTranslate,
  TRANSLATIONS,
  typed,
  withTranslations,
  wordExercise,
  type WordTask,
  writable,
} from './rounds.ts';
import { shortMeaning } from './meaning.ts';
import { returningIn, returnLessons, returnsOf, wordsReturning, type Returning } from './spiral.ts';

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
  /** Grammar from an earlier unit, brought back: the card. */
  lookback?: string;
  /** A single word asked from memory: tapping it must not show the answer. */
  recall?: boolean;
  /** New words shown on a card, with their meaning, before they are used. Not scored. */
  meet?: boolean;
  /** Words highlighted here: new on this card, or used in a sentence for the first time. */
  fresh?: string[];
  /** A sentence already taken, to write in Serbian from memory: no tap hints before answering. */
  closed?: boolean;
  /** A new sentence for older words (content/practice): the situation, question or sentence it starts from. */
  practice?: PracticeItem;
  /** Items that stand in the sentence in another form: item → form. */
  as?: Record<string, string>;
  /** A Cyrillic text (Ćirilica module): how it reads in Latin, shown after the answer. */
  cyrillic?: { reading?: string; handwritten: boolean };
  /** The line a reply answers, when a word of the reply is to be written. */
  answers?: { speaker: string; line: string; translation: string };
  /** Part of a longer text: what can be seen of it here (see passages.ts). */
  /** `at`: the sentences that answer the question. */
  passage?: { text: PassageEx; show: 'player' | 'text' | 'nothing'; at?: [number, number][] };
}

export type SessionKind = 'lesson' | 'unit-review' | 'test-out' | 'checkpoint' | 'review' | 'weak' | 'listening' | 'sounds' | 'text' | 'cyrillic';

export interface Session {
  kind: SessionKind;
  title: string;
  steps: SessionStep[];
  /** For lessons: the lesson being taken. */
  lesson?: Lesson;
  /** For lessons: which round this is, from 1 (see rounds.ts). */
  round?: number;
  /** A short second round: the first was right without help. */
  quick?: boolean;
  unit?: Unit;
  /** Ćirilica module: the lesson id under which it is saved, and its opening card. */
  cyrillicId?: string;
  /** A longer text: the id under which it is saved. */
  textId?: string;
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

/** Grammar of an earlier unit, asked again. */
const lookBackStep = (course: Course, r: Returning, n: number): SessionStep => ({
  ...step(r.ex, r.unit, r.lesson, itemsIn(r.ex, taughtUpTo(course, r.unit.id)), n),
  recycled: true,
  ...(r.back.card && { lookback: r.back.card }),
});

/**
 * Sentences for words used nowhere later: one in each word lesson of the unit (two where many wait),
 * the rest in its review. New sentences written for them have their lesson; those the words were
 * learned in fill the places left.
 */
const REVIEW_RETURNS = 3;
function returnsIn(course: Course, unit: Unit, lesson: Lesson): Returning[] {
  const all = wordsReturning(course, unit.id);
  const load = new Map(unit.lessons.filter((l) => l.kind === 'parts').map((l) => [l, backIn(course, l).length]));
  const written = [...load.values()].reduce((a, b) => a + b, 0);
  const out: Returning[] = [];
  for (const r of all.slice(0, Math.max(0, Math.max(load.size, written + all.length - REVIEW_RETURNS) - written))) {
    const [to, n] = [...load].reduce((a, b) => (b[1] < a[1] ? b : a));
    load.set(to, n + 1);
    if (to === lesson) out.push(r);
  }
  return out;
}

const backIn = (course: Course, lesson: Lesson) => (course.practice.get(lesson.id) ?? []).filter((p) => p.back);

/** An exercise from the pool; new sentences bring their situation or question along. */
const entryStep = (p: PoolEntry, ex: Exercise, targets: string[], n: number): SessionStep => ({
  ...step(ex, p.unit, p.lesson, targets, n),
  ...(p.practice && { practice: p.practice, as: p.as }),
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
    session.steps = pace(course, session.steps, progress, unit.id, (ex) => itemsIn(ex, glossary), rng);
  }
  return challenging(course, session, rng, progress);
}

/** Gives every exercise of a session wrong answers worth thinking about (see challenge.ts). */
function challenging(course: Course, session: Session, rng: Rng, progress?: Progress): Session {
  const met = new Set<string>();
  const words = progress && newWordTest(course, progress);
  const steps = session.steps.map((s): SessionStep => {
    s.fresh?.forEach((k) => {
      met.add(k);
      words?.learn(k);
    });
    if (s.meet) return s;
    const known = (k: string) => !progress || met.has(k) || !!progress.cards[wordItem(k)] || (course.glossary.get(k)?.unit ?? 'z') < s.unitId;
    const taught = (k: string) => (course.glossary.get(k)?.unit ?? 'z') < s.unitId;
    const strange = words && ((sr: string) => keysIn(sr, (k) => course.glossary.has(k)).some((k) => words.isNew(k) && !taught(k)));
    const ex = sharpen(s.ex, { course, unit: s.unitId, rng, known, strange, round: session.round, gentle: !!s.fresh?.length, sentences: heardIn(course, s.unitId) });
    return ex === s.ex ? s : { ...s, ex };
  });
  return { ...session, steps };
}

const heardCache = new WeakMap<Course, Map<string, string[]>>();

/** The listening sentences of a unit and the one before: wrong answers for each other. */
function heardIn(course: Course, unitId: string): string[] {
  let units = heardCache.get(course);
  if (!units) heardCache.set(course, (units = new Map()));
  let list = units.get(unitId);
  if (!list) {
    const unit = course.units.find((u) => u.id === unitId);
    const before = course.units[course.units.indexOf(unit!) - 1];
    list = [...new Set([unit, before].flatMap((u) => u?.lessons.flatMap((l) => l.exercises.flatMap((e) => (e.type === 'listen' ? [e.text] : []))) ?? []))];
    units.set(unitId, list);
  }
  return list;
}

/** Words asked one by one in a recall round, at least and at most; what is left of a long list goes into pairs. */
const RECALL_WORDS = 4;
const MOST_WORDS = 8;
/** Sentences in a recall round: TRANSLATIONS to translate whole, the others heard, completed or answered. */
const RECALL_SENTENCES = 5;
/** New sentences for older words in a recall round, at most. */
const RECALL_PRACTICE = 2;
/** A recall round is topped up with earlier words and more sentences to about this size. */
const RECALL_SIZE = 12;
/** A quick round: so many words, whole sentences, new sentences for older words and words used nowhere later. */
const QUICK = { words: 6, sentences: 2, practice: 1, returned: 1 };
/** Words longest overdue, asked by themselves: some only ever stand in a matching pair, so no sentence brings them back. */
const OVERDUE_WORDS = 2;

/**
 * Round 2 and 3 of a word lesson. Every word of the lesson is written from memory; whole
 * sentences are translated; others come back in a harder form, together with words due
 * from earlier lessons. A quick round has only the first two, and what the plan brings back.
 */
function recallSession(course: Course, unit: Unit, lesson: Lesson, progress: Progress, today: string, round: number, rng: Rng): Session {
  const glossary = taughtUpTo(course, unit.id);
  const has = (k: string) => glossary.has(k);
  const gold = round > requiredRounds(lesson);
  const quick = !gold && quickRound(progress, lesson);
  const reps = (k: string) => progress.cards[wordItem(k)]?.reps ?? 0;
  // The least known words first; words of several forms (šuma, šumu) keep their turn.
  const words = shuffle(lessonWords(course, unit, lesson), rng).sort((a, b) => reps(a) - reps(b));
  const wanted = new Set(words);
  let n = 0;
  const key = (id: string) => `${lesson.id}/round${round}/${id}/${n++}`;

  // Words of the unit's other lessons already taken, the least known first.
  const met = unit.lessons
    .filter((l) => l.id !== lesson.id && progress.lessons[l.id])
    .flatMap((l) => lessonWords(course, unit, l))
    .filter((k) => writable(course, k))
    .sort((a, b) => reps(a) - reps(b));
  const mine = words.slice(0, quick ? QUICK.words : MOST_WORDS);
  const asked = [...mine, ...met.slice(0, Math.max(0, RECALL_WORDS + (gold ? 2 : quick ? -1 : 0) - mine.length))];
  const wordSteps = asked.map((k, i): SessionStep => {
    const ex = wordExercise(course, k, 'type', i, rng);
    return { key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: [wordItem(k)], recall: true };
  });

  const own = unitPool(course, unit).filter((p) => p.lesson.id === lesson.id && !p.practice && p.ex.type !== 'match');
  const backs = returningIn(course, lesson.id).map((r, i) => lookBackStep(course, r, 200 + i));
  const backSentences = new Set(backs.map((s) => fullSentence(s.ex)));
  // Older words in new sentences: some in round two, the others in the gold round.
  const all = practiceIn(course, unit, lesson);
  const fresh = all.filter((p) => !p.practice!.back);
  const practiceSteps = (gold ? [...fresh.slice(RECALL_PRACTICE), ...fresh] : fresh).slice(0, quick ? QUICK.practice : RECALL_PRACTICE).map((p, i) => entryStep(p, p.ex, p.items, 300 + i));
  const returned = [
    ...all.filter((p) => p.practice!.back).map((p, i) => entryStep(p, p.ex, p.items, 400 + i)),
    ...returnsIn(course, unit, lesson).map((r, i): SessionStep => ({ ...lookBackStep(course, r, 450 + i), ex: typed(r.ex, rng) })),
  ].slice(0, !quick ? 2 : backs.length > 2 ? 0 : QUICK.returned);
  // A crowded lesson leaves one of its new sentences to the later rounds and reviews.
  if (returned.length > 1 && backs.length > 1) practiceSteps.splice(1);
  const newSentences = new Set([...practiceSteps, ...returned].flatMap((s) => s.practice ?? []));
  const earlierSteps = recycle(course, lesson, progress, dayNumber(today), rng, true)
    .filter((s) => (!fullSentence(s.ex) || !backSentences.has(fullSentence(s.ex))) && !(s.practice && newSentences.has(s.practice)))
    .slice(0, quick ? 0 : Math.max(returned.length ? 0 : 1, RECYCLED_PER_LESSON - practiceSteps.length - returned.length));
  const overdue = overdueWords(progress, dayNumber(today), has)
    .filter((k) => writable(course, k) && !wanted.has(k) && !asked.includes(k) && !earlierSteps.some((s) => s.targets.includes(wordItem(k))))
    .slice(0, quick || returned.length > 1 || asked.length > MOST_WORDS - OVERDUE_WORDS ? 0 : OVERDUE_WORDS);
  const overdueSteps = overdue.map((k, i): SessionStep => {
    const ex = wordExercise(course, k, 'type', asked.length + i, rng);
    return { key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: [wordItem(k)], recall: true, recycled: true };
  });
  const whole = quick ? QUICK.sentences : TRANSLATIONS;
  const sentences = quick ? whole : Math.max(RECALL_SENTENCES - (asked.length > RECALL_WORDS + 2 ? 1 : 0) - (returned.length > 1 ? 1 : 0), RECALL_SIZE - 1 - asked.length - practiceSteps.length - returned.length - earlierSteps.length - overdueSteps.length - backs.length);
  const weight = (id: string) => (wanted.has(itemKey(id)) ? 3 : 1);
  const asStep = (ex: Exercise, items: string[]): SessionStep => ({ key: key(ex.id), ex, lessonId: lesson.id, unitId: unit.id, targets: items });
  // Whole sentences first, each one once: into Serbian, then into English, then listening ones made into translations.
  const usedSentences = new Set<string | undefined>();
  const translations: SessionStep[] = [];
  const translate = (entries: readonly PoolEntry[], upTo: number) => {
    for (const p of cover(entries, entries.length, weight, rng)) {
      if (translations.length >= upTo) return;
      const ex = isTranslation(p.ex) ? typed(p.ex, rng) : toTranslate(p.ex, unit, rng);
      if (!ex || usedSentences.has(sentenceOf(p.ex))) continue;
      usedSentences.add(sentenceOf(p.ex));
      translations.push(asStep(ex, p.items));
    }
  };
  const toSerbian = own.filter((p) => isTranslation(p.ex) && p.ex.direction === 'to-sr');
  translate(toSerbian, whole - 1);
  translate(own.filter((p) => isTranslation(p.ex) && p.ex.direction === 'to-en'), quick ? 0 : whole);
  translate(toSerbian, whole);
  translate(own, whole);
  const others = own.filter((p) => !usedSentences.has(sentenceOf(p.ex)) || !sentenceOf(p.ex));
  const chosen = cover(others, sentences - translations.length, weight, rng);
  // A short lesson runs out: a translated sentence may come back, heard or with a gap.
  const again = own.filter((p) => !chosen.includes(p) && !translations.some((t) => t.ex === p.ex));
  chosen.push(...cover(again, sentences - translations.length - chosen.length, weight, rng));
  /** A reply is written too: one word of it, after the line it answers. */
  const harderStep = (s: SessionStep, words: Set<string>): SessionStep => {
    const reply = s.ex.type === 'dialogue' ? replied(course, s.ex, words, has, rng) : null;
    if (s.ex.type !== 'dialogue' || !reply) return { ...s, ex: harder(s.ex, words, has, rng) };
    return { ...s, ex: reply, answers: { speaker: s.ex.speaker, line: s.ex.line, translation: s.ex.translation } };
  };
  const otherSteps = chosen.map((p) => harderStep(asStep(p.ex, p.items), wanted));
  const sentenceSteps = translations.flatMap((t, i) => [t, ...otherSteps.slice(i, i + 1)]).concat(otherSteps.slice(translations.length));

  // A translation from an earlier lesson stays one; the rest gets harder.
  const harderEarlier = earlierSteps.map((s): SessionStep => {
    const again = { ...s, key: key(s.key) };
    return isTranslation(s.ex) ? { ...again, ex: typed(s.ex, rng) } : harderStep(again, new Set(s.targets.filter(isWordItem).map(itemKey)));
  });
  const earlier = [...practiceSteps.slice(0, 1), ...backs.slice(0, 1), ...returned.slice(0, 1), ...harderEarlier.slice(0, 1), ...practiceSteps.slice(1), ...returned.slice(1), ...backs.slice(1), ...overdueSteps, ...harderEarlier.slice(1)];

  // Pairs, for a lesson of many words: those not asked yet, topped up with the unit's words met so far.
  const pairSteps: SessionStep[] = [];
  let left = quick ? [] : words.slice(mine.length);
  const extra = met.filter((k) => !asked.includes(k)).slice(0, 12);
  while (left.length && pairSteps.length < 4) {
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
  }

  // Pairs warm up; then words and sentences take turns, with the earlier material in between.
  const steps: SessionStep[] = [...pairSteps.slice(0, 1)];
  const rest = [wordSteps, sentenceSteps, earlier, pairSteps.slice(1)].map((s) => [...s]);
  for (let turn = 0; rest.some((s) => s.length); turn++) {
    for (const [i, list] of rest.entries()) if (list.length && (i !== 2 || turn % 2 === 1 || !rest[0].length)) steps.push(list.shift()!);
  }
  return { kind: 'lesson', title: lesson.title, lesson, unit, steps, round, ...(quick && { quick }) };
}

/** The Serbian sentence of an exercise, with its gap filled. */
const fullSentence = (ex: Exercise): string | undefined => sentenceOf(ex) ?? sentenceWithMeaning(ex)?.[0];

/** A few letters that stand for a sentence: kept with a word, so that its next review can take another one. */
const markOf = (sentence: string): string => {
  let h = 2166136261;
  for (const c of glossKey(sentence)) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36).slice(-4);
};
export const markOfStep = (s: SessionStep): string | undefined => {
  const sentence = fullSentence(s.ex);
  return sentence && markOf(sentence);
};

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

/** `practice`: new sentences may come too. They are written, so not in a first round. */
function recycle(course: Course, lesson: Lesson, progress: Progress, t: number, rng: Rng, practice = false): SessionStep[] {
  const urgency = (id: string) => {
    const c = progress.cards[id];
    if (!c) return -Infinity;
    if (c.due <= t) return 100 + (t - c.due); // due now: most urgent
    return 50 - Math.min(49, c.due - t) - Math.min(10, c.reps); // soon due or rarely seen
  };
  const candidates = pool(course, startedUnits(course, progress))
    .filter((p) => p.lesson.id !== lesson.id && progress.lessons[p.lesson.id] && p.ex.type !== 'match' && !isTalk(p.ex) && (practice || !p.practice))
    .map((p) => {
      const known = p.items.filter((id) => progress.cards[id]);
      const due = p.asks.filter((id) => progress.cards[id] && progress.cards[id].due <= t).length;
      return { ...p, known, score: Math.max(...known.map(urgency)) / 10 + 10 * Math.min(due, 6) + rng() };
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
  return chosen.map((c, i) => ({ ...entryStep(c, c.ex, c.known, 100 + i), recycled: true }));
}

/**
 * A conversation to follow or to take part in. A session has one at most: its lesson's own, or the
 * roleplay that ends a unit review. What comes back from other lessons is always something to write,
 * put together or hear.
 */
export const isTalk = (ex: Exercise) => ex.type === 'conversation' || ex.type === 'dialogue' || ex.type === 'roleplay';

/** Exercises worth reusing outside their lesson (not the long conversation). */
const REUSABLE: ExerciseType[] = ['dialogue', 'tiles', 'type', 'listen', 'match', 'fill', 'aspect', 'choice'];
/** A question in Serbian is about the conversation before it: nobody could answer it elsewhere. */
const isReusable = (ex: Exercise) => REUSABLE.includes(ex.type) && !(ex.type === 'choice' && (ex.optionsLang === 'en' || questionParts(ex.question).sr));

interface PoolEntry {
  readonly ex: Exercise;
  readonly unit: Unit;
  readonly lesson: Lesson;
  readonly items: string[];
  /** The items it really asks for: of a sentence with a gap, only the missing word. */
  readonly asks: string[];
  readonly practice?: PracticeItem;
  readonly as?: Record<string, string>;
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
        .map((ex) => {
          const items = itemsIn(ex, glossary);
          return { ex, unit, lesson, items, asks: askedIn(ex, items, (k) => glossary.has(k)) };
        }),
    );
    entries = [...entries, ...unit.lessons.flatMap((lesson) => (course.practice.get(lesson.id) ?? []).map((p) => practiceEntry(course, unit, lesson, p)))];
    units.set(unit, entries);
  }
  return entries;
}

function practiceEntry(course: Course, unit: Unit, lesson: Lesson, practice: PracticeItem): PoolEntry {
  const { items, as } = practiceWords(course, practice);
  return { ex: practiceExercise(practice), unit, lesson, items, asks: items, practice, as };
}

const practiceIn = (course: Course, unit: Unit, lesson: Lesson) => unitPool(course, unit).filter((p) => p.practice && p.lesson.id === lesson.id);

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

/** Look-backs and new sentences for older words in a unit review. */
const REVIEW_BACKS = 2;
const REVIEW_PRACTICE = 4;

/** The trophy: a mix of the whole unit, plus a few items from earlier units. */
export function unitReviewSession(course: Course, unit: Unit, rng: Rng = Math.random, progress?: Progress): Session {
  const index = course.units.indexOf(unit);
  // Words got wrong or seldom practised weigh more, so the review goes where it is needed.
  const weight = (id: string) => {
    const c = progress?.cards[id];
    return !c ? 1 : 1 + (isWeak(c) ? 2 : 0) + (c.reps < 3 ? 1 : 0);
  };
  const practised = (items: string[]) => Math.min(...items.map((id) => progress?.cards[id]?.last ?? 0));
  const longestAgo = <T,>(list: readonly T[], items: (x: T) => string[]): T[] =>
    list.map((x) => [practised(items(x)), rng(), x] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , x]) => x);
  // Words used nowhere later, those practised longest ago first: a quick round leaves some out.
  const returned = longestAgo(wordsReturning(course, unit.id), (r) => itemsIn(r.ex, taughtUpTo(course, r.unit.id))).slice(0, REVIEW_RETURNS);
  const sentences = pool(course, [unit]).filter((p) => p.practice);
  const written = longestAgo(sentences.filter((p) => p.practice!.back), (p) => p.items).slice(0, REVIEW_RETURNS - returned.length);
  const practice = cover(sentences.filter((p) => !written.includes(p)), REVIEW_PRACTICE, weight, rng);
  const own = [...practice, ...cover(pool(course, [unit]).filter((p) => !p.practice && !isTalk(p.ex)), 15 - practice.length, weight, rng)];
  const latest = Math.max(0, ...Object.values(progress?.cards ?? {}).map((c) => c.last));
  const isDue = (id: string) => (progress?.cards[id]?.due ?? Infinity) <= latest;
  // Grammar from earlier units that came back in this one takes the place of some of the older sentences.
  const backs = shuffle(unit.lessons.flatMap((l) => returningIn(course, l.id)), rng).slice(0, REVIEW_BACKS);
  const earlier = cover(shuffle(pool(course, course.units.slice(0, index)).filter((p) => !p.practice && !isTalk(p.ex)), rng).slice(0, 400), Math.max(0, (backs.length ? 2 : 3) - returned.length - written.length), (id) => (isDue(id) ? 1 : 0), rng);
  const finale = unit.lessons.flatMap((l) => l.exercises.filter((e) => e.type === 'roleplay').map((ex) => ({ ex, lesson: l })));
  const steps = shuffle([...[...own, ...written, ...earlier].map((p, i) => entryStep(p, typed(p.ex, rng), p.items, i)), ...backs.map((r, i) => lookBackStep(course, r, 100 + i)), ...returned.map((r, i) => ({ ...lookBackStep(course, r, 200 + i), ex: typed(r.ex, rng) }))], rng);
  if (finale.length) {
    const f = pick(finale, rng);
    steps.push(step(f.ex, unit, f.lesson, itemsIn(f.ex, taughtUpTo(course, unit.id)), steps.length));
  }
  return challenging(course, { kind: 'unit-review', title: `${unit.title} · Unit review`, unit, steps }, rng, progress);
}

/** Units one test can jump over: more would unlock words by the hundred on a handful of questions. */
export const JUMP_MAX = 12;
/** Questions about every unit jumped over, and at least so many in all. */
const JUMP_QUESTIONS = 3;
const JUMP_LEAST = 20;

/** The units a test up to this one would skip: those not done yet. */
export function unitsToSkip(course: Course, unit: Unit, progress?: Progress): Unit[] {
  return course.units.slice(0, course.units.indexOf(unit) + 1).filter((u) => !progress?.units[u.id]);
}

/** Jump ahead: a test over every unit it skips, up to and including this one. In each, a sentence has to be put into Serbian. */
export function testOutSession(course: Course, unit: Unit, rng: Rng = Math.random, progress?: Progress): Session {
  const units = unitsToSkip(course, unit, progress);
  const each = Math.max(JUMP_QUESTIONS, Math.ceil(JUMP_LEAST / Math.max(1, units.length)));
  const chosen = units.flatMap((u, ui) => {
    const left = shuffle(unitPool(course, u), rng).filter((p) => p.ex.type !== 'match' && !isTalk(p.ex) && !p.practice);
    const kinds: ((ex: Exercise) => boolean)[] = [toSerbianSentence, (ex) => ex.type === 'listen' || isTranslation(ex), () => true];
    return Array.from({ length: Math.min(each, left.length) }, (_, i): PoolEntry => {
      const at = left.findIndex((p) => kinds[i % kinds.length](p.ex));
      const [p] = left.splice(Math.max(0, at), 1);
      return { ...p, ex: (ui + i) % 2 ? typed(p.ex, rng) : p.ex };
    });
  });
  const steps = shuffle(chosen, rng).map((p, i) => step(p.ex, p.unit, p.lesson, p.items, i));
  return challenging(course, { kind: 'test-out', title: `Jump to ${unit.title}`, unit, steps }, rng);
}

const toSerbianSentence = (ex: Exercise) => isTranslation(ex) && ex.direction === 'to-sr';

/** End of a section: the story with its questions, then a test over the section. */
export function checkpointSession(course: Course, unit: Unit, rng: Rng = Math.random): Session {
  const glossary = taughtUpTo(course, unit.id);
  const story = (unit.checkpoint?.exercises ?? []).map((ex, i) => ({
    ...step(ex, unit, undefined, itemsIn(ex, glossary), i),
    key: `${unit.id}-checkpoint/${ex.id}/${i}`,
  }));
  const sectionUnits = course.units.filter((u) => u.level === unit.level && u.section === unit.section);
  const test = shuffle(pool(course, sectionUnits).filter((p) => !isTalk(p.ex)), rng)
    .slice(0, 12)
    .map((p, i) => entryStep(p, typed(p.ex, rng), p.items, 200 + i));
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
    for (const [card, lessons] of returnLessons(course)) map.set(card, [...(map.get(card) ?? []), ...lessons]);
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
/** In one review at most: weak items (they tire), questions on grammar, exercises of one kind, sentences to type. */
const MOST = { weak: 4, grammar: 3, kind: 5, typed: 6 };
/** Words that change their form. */
const CHANGES = new Set(['noun', 'verb', 'adjective']);
/** What a sentence loses when the word had it last time. */
const AGAIN = 6;
/** Every so many-th item in the queue is the longest overdue. */
const OLDEST = 2;

/**
 * What to review first when there is more than fits: a few weak items, then what is still
 * likely to be remembered (saving it costs least), and every fourth one the longest overdue,
 * so that nothing waits for ever.
 */
export function reviewOrder(due: [string, Card][], today: number): string[] {
  const weak = due.filter(([, c]) => isWeak(c)).sort(([, a], [, b]) => weakness(a) - weakness(b)).slice(0, MOST.weak);
  const rest = due.filter((d) => !weak.includes(d));
  const fresh = [...rest].sort(([, a], [, b]) => retrievability(b, today) - retrievability(a, today));
  const old = [...rest].sort(([, a], [, b]) => a.due - b.due);
  const out = new Set(weak.map(([id]) => id));
  for (let i = 1, f = 0, o = 0; f < fresh.length; i++) out.add(i % OLDEST === 0 ? old[o++][0] : fresh[f++][0]);
  return [...out];
}

/** Two forms of one dictionary word: "idem" and "išli", not "koža" and "koza". */
function sameWord(course: Course, a: string, b: string): boolean {
  const lemmas = new Set(readingsOf(course.forms, a).map((r) => r.lemma));
  return readingsOf(course.forms, b).some((r) => lemmas.has(r.lemma));
}

const askedIn = (ex: Exercise, items: string[], has: (k: string) => boolean): string[] =>
  ex.type === 'fill' ? [...keysIn(ex.accepted[0], has).map(wordItem), ...items.filter((id) => !isWordItem(id))] : items;

/**
 * Review: due items first (or weak ones). Each exercise comes from a lesson already done and
 * brings back as many due words as possible; words met a few times are asked for in Serbian.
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
  const has = (k: string) => course.glossary.has(k);
  let queue: string[];
  if (mode === 'weak') {
    queue = cards.filter(([, c]) => isWeak(c)).sort(([, a], [, b]) => weakness(a) - weakness(b)).map(([id]) => id);
  } else {
    const due = cards.filter(([, c]) => c.due <= t);
    // Nothing due: practise anyway, starting with what is due soonest.
    queue = due.length ? reviewOrder(due, t) : cards.sort(([, a], [, b]) => a.due - b.due).slice(0, REVIEW_SIZE).map(([id]) => id);
  }
  const waiting = new Set(queue);
  const mature = (id: string) => mode === 'weak' || (progress.cards[id]?.reps ?? 0) >= 2 || (progress.cards[id]?.lapses ?? 0) > 0;

  const byItem = new Map<string, PoolEntry[]>();
  const front = new Set(queue.slice(0, REVIEW_SIZE * 6));
  for (const p of pool(course, startedUnits(course, progress))) {
    if (!progress.lessons[p.lesson.id]) continue;
    for (const id of p.asks) if (front.has(id)) byItem.set(id, [...(byItem.get(id) ?? []), p]);
  }

  // A grammar pattern can also come back in the sentences chosen for its later units.
  for (const id of front) {
    if (isWordItem(id)) continue;
    for (const r of returnsOf(course, itemKey(id))) {
      if (!progress.lessons[r.lesson.id]) continue;
      const items = itemsIn(r.ex, taughtUpTo(course, r.unit.id));
      byItem.set(id, [...(byItem.get(id) ?? []), { ex: r.ex, unit: r.unit, lesson: r.lesson, items, asks: askedIn(r.ex, items, has) }]);
    }
  }

  // A word that stands in one sentence only, and had it last time, comes back in another of its forms
  // ("idem" in "Nismo išli"): that keeps it alive as it does anywhere (evidence.ts), and nothing more.
  // Weak words have to be written themselves.
  const { at } = wordIndex(course);
  const kin = new Map<string, string[]>();
  for (const id of front) {
    const word = isWordItem(id) ? at.get(itemKey(id)) : undefined;
    const card = progress.cards[id];
    if (!word || word.chunk || !CHANGES.has(word.pos) || !card?.said || card.reps < 2 || isWeak(card)) continue;
    const own = new Set((byItem.get(id) ?? []).flatMap((p) => fullSentence(p.ex) ?? []));
    if (own.size === 1 && markOf([...own][0]) === card.said) kin.set(word.family, [...(kin.get(word.family) ?? []), id]);
  }
  if (kin.size)
    for (const p of pool(course, startedUnits(course, progress))) {
      if (!isTranslation(p.ex) || p.ex.direction !== 'to-sr' || !progress.lessons[p.lesson.id]) continue;
      for (const form of p.items) {
        const word = isWordItem(form) ? at.get(itemKey(form)) : undefined;
        for (const id of (word && !word.chunk && kin.get(word.family)) || [])
          if (!p.items.includes(id) && sameWord(course, itemKey(id), itemKey(form))) byItem.set(id, [...(byItem.get(id) ?? []), { ...p, asks: [...p.asks, id] }]);
      }
    }

  interface Choice {
    p: PoolEntry;
    ex: Exercise;
    score: number;
  }
  const used = new Set<unknown>();
  const kinds = new Map<string, number>();
  const count = (k: string) => kinds.get(k) ?? 0;
  const add = (k: string) => kinds.set(k, count(k) + 1);
  const steps: SessionStep[] = [];

  const hadLast = (id: string, sentence: string | undefined) => !!sentence && progress.cards[id]?.said === markOf(sentence);
  const rate = (p: PoolEntry, ex: Exercise, write: boolean, item: string): Choice => {
    const asks = (ex === p.ex || ex.type !== 'fill' ? p.asks : askedIn(ex, p.items, has)).filter((id) => waiting.has(id));
    const sentence = fullSentence(p.ex);
    // Not the sentence it had last time, while there is another. The other words due in it count for less.
    const again = asks.reduce((sum, id) => sum + (hadLast(id, sentence) ? (id === item ? AGAIN : AGAIN / 3) : 0), 0);
    const inSerbian = ex.type === 'fill' ? !ex.options : (ex.type === 'type' || ex.type === 'tiles') && ex.direction === 'to-sr';
    const kind = inSerbian ? (write ? 4 : 0) + (ex.type === 'type' ? 1 : 0) : ex.type === 'match' ? -2 : write ? 0 : 1;
    return { p, ex, score: 1.5 * asks.length + kind - (count(ex.type) >= MOST.kind ? 6 : count(ex.type)) - again + rng() };
  };
  const choose = (item: string): Choice | undefined => {
    let best: Choice | undefined;
    const consider = (c: Choice) => {
      if (!best || c.score > best.score) best = c;
    };
    const write = mature(item);
    for (const p of byItem.get(item) ?? []) {
      if (used.has(p.ex) || used.has(fullSentence(p.ex) ?? p.ex) || (isTalk(p.ex) && count(p.ex.type))) continue;
      const ex = write && count('type') < MOST.typed ? typed(p.ex, rng) : p.ex;
      consider(rate(p, ex, write, item));
      // A sentence only read or heard so far: the due word can be left out of it, to be written.
      if (write && isWordItem(item) && (ex.type === 'listen' || (isTranslation(ex) && ex.direction === 'to-en'))) {
        const [sentence, english] = ex.type === 'listen' ? [ex.text, ex.translation] : [ex.prompt, ex.accepted[0]];
        const gap = english ? gapped(ex, sentence, english, new Set([itemKey(item)]), has, rng) : null;
        if (gap?.type === 'fill' && glossKey(gap.accepted[0]) === itemKey(item)) consider(rate(p, gap, true, item));
      }
    }
    return best;
  };
  const take = ({ p, ex }: Choice, item: string) => {
    used.add(p.ex).add(fullSentence(p.ex) ?? p.ex);
    steps.push(entryStep(p, ex, p.items.filter((id) => progress.cards[id]), steps.length));
    add(ex.type);
    for (const id of [item, ...askedIn(ex, p.items, has)]) waiting.delete(id);
  };

  for (const item of queue) {
    if (steps.length >= REVIEW_SIZE) break;
    if (!waiting.has(item)) continue; // came up in another exercise
    if (!isWordItem(item) && count('grammar') >= MOST.grammar) continue;
    const best = choose(item);
    if (best) take(best, item);
    else if (isWordItem(item)) {
      const n = steps.length;
      const unit = course.units.find((u) => u.id === course.glossary.get(itemKey(item))!.unit)!;
      const task: WordTask = mature(item) ? 'type' : n % 2 ? 'meaning' : 'pick';
      steps.push({ ...step(wordExercise(course, itemKey(item), task, n, rng), unit, undefined, [item], n), recall: true });
      add('type');
      waiting.delete(item);
    } else continue;
    if (!isWordItem(item)) add('grammar');
  }
  return challenging(course, { kind: mode, title: mode === 'weak' ? 'Weak items' : 'Review', steps: mixed(shuffle(steps, rng)) }, rng, progress);
}

/** Two exercises of one kind, or on one unit, don't follow each other when it can be helped. */
function mixed(steps: SessionStep[]): SessionStep[] {
  const left = [...steps];
  const out: SessionStep[] = [];
  while (left.length) {
    const last = out.at(-1);
    let at = left.findIndex((s) => s.ex.type !== last?.ex.type && s.unitId !== last?.unitId);
    if (at < 0) at = left.findIndex((s) => s.ex.type !== last?.ex.type);
    out.push(...left.splice(Math.max(0, at), 1));
  }
  return out;
}

/** Questions in a listening session. */
const LISTENING = 10;
/** Of them, longer sentences to write down: words at least, letters at most. */
const LONG_IN_LISTENING = 4;
const LONG_DICTATION = 7;
const LONGEST_DICTATION = 90;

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
  // Typed ones come from the longer lines, as far as there are any: every second place, from the second on.
  const mixed = shuffle(unique, rng);
  const long = mixed.filter((l) => l.text.split(' ').length >= LONG_DICTATION && l.text.length <= LONGEST_DICTATION).slice(0, LONG_IN_LISTENING);
  const short = mixed.filter((l) => !long.includes(l));
  const places = Array.from({ length: LISTENING }, (_, n) => (n % 2 === 1 && long.length ? long.shift() : short.shift()));
  const chosen = [...places, ...long].filter((l) => l !== undefined).slice(0, LISTENING);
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

export function sessionXp(kind: SessionKind, opts: { perfect: boolean; repeat?: boolean; passed?: boolean }): number {
  const bonus = opts.perfect ? 5 : 0;
  const failed = opts.passed === false; // only tests can be failed: a poor daily review was still practice
  switch (kind) {
    case 'lesson':
    case 'text':
    case 'cyrillic':
      return (opts.repeat ? 5 : 10) + bonus;
    case 'unit-review':
      return failed ? 0 : 15 + bonus;
    case 'test-out':
    case 'checkpoint':
      return failed ? 0 : 20;
    default:
      return 10 + bonus;
  }
}
