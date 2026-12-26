// Rounds: every word lesson is taken more than once, like the rings around Duolingo's
// lessons. Round 1 teaches; round 2 asks for the same words from memory, written; the last,
// optional round (gold) has more of them. After a first round without mistakes or help, round 2 is a short one.
//
// Rounds are counted from `progress.lessons[id].times`, so saved progress stays valid.
import type { Course } from '../content/course.ts';
import { GAP, type Exercise, type Lesson, type Unit } from '../content/schema.ts';
import { written } from '../content/names.ts';
import { serbianTexts, taughtTexts, tileWords } from '../content/texts.ts';
import type { Progress } from '../progress/progress.ts';
import { glossKey, keysIn, segment } from './gloss.ts';
import { bareParts, meaningParts, shortMeaning } from './meaning.ts';
import { wrongOptions } from './challenge.ts';
import { wordIndex } from './nearmiss.ts';
import { shuffle, type Rng } from './random.ts';

/** Rounds needed before the path moves on. */
export const requiredRounds = (lesson: Lesson): number => (lesson.kind === 'parts' ? 2 : 1);

/** One more round, optional, turns the lesson gold. */
export const goldRounds = (lesson: Lesson): number => requiredRounds(lesson) + 1;

/** First round this good (%), with nothing looked up: the second is a short one. */
export const ACED = 95;
export const quickRound = (progress: Progress, lesson: Lesson): boolean => lesson.kind === 'parts' && progress.lessons[lesson.id]?.times === 1 && !!progress.lessons[lesson.id].aced;

/** Rounds done so far. A finished or skipped unit counts as having its required rounds. */
export function roundsDone(progress: Progress, unit: Unit, lesson: Lesson): number {
  const times = progress.lessons[lesson.id]?.times ?? 0;
  return Math.min(goldRounds(lesson), progress.units[unit.id] ? Math.max(times, requiredRounds(lesson)) : times);
}

// ---------- Which words belong to which lesson ----------

const wordsCache = new WeakMap<Unit, Map<string, string[]>>();

/**
 * Every word a unit teaches, shared out over its word lessons: each one goes to the first
 * that practises it. So recalling each lesson's words leaves none of the unit's out.
 */
export function lessonWords(course: Course, unit: Unit, lesson: Lesson): string[] {
  let shared = wordsCache.get(unit);
  if (!shared) {
    shared = new Map(unit.lessons.map((l) => [l.id, []]));
    const own = new Set(Object.keys(unit.glossary).map(glossKey).filter((k) => course.glossary.get(k)?.unit === unit.id));
    const parts = unit.lessons.filter((l) => l.kind === 'parts');
    const has = (k: string) => course.glossary.has(k);
    const uses = (texts: (ex: Exercise) => string[]) =>
      parts.map((l) => {
        const keys = l.exercises.flatMap((ex) => texts(ex).flatMap((t) => keysIn(t, has)));
        return new Set(keys.flatMap((k) => [k, ...k.split(' ')]));
      });
    const taught = uses(taughtTexts);
    const seen = uses(serbianTexts);
    let next = 0;
    for (const key of own) {
      let i = taught.findIndex((s) => s.has(key));
      if (i < 0) i = seen.findIndex((s) => s.has(key));
      if (i < 0 && parts.length) i = next++ % parts.length; // only met in the conversations
      if (i >= 0) shared.get(parts[i].id)!.push(key);
    }
    wordsCache.set(unit, shared);
  }
  return shared.get(lesson.id) ?? [];
}

// ---------- Exercises about one word ----------

export type WordTask = 'meaning' | 'pick' | 'type';

interface WordInfo {
  key: string;
  unit: string;
  chunk: boolean;
  meaning: string;
  /** Meanings without and with their form label ("forest", "forest|object"). */
  bare: string[];
  parts: string[];
}

const infoCache = new WeakMap<Course, { list: WordInfo[]; at: Map<string, number>; byPart: Map<string, WordInfo[]> }>();

/** The glossary in teaching order with its meanings taken apart: slow to work out, so once. */
function wordInfo(course: Course) {
  let info = infoCache.get(course);
  if (!info) {
    const list = [...course.glossary].map(
      ([key, g]): WordInfo => ({
        key,
        unit: g.unit,
        chunk: key.includes(' '),
        meaning: shortMeaning(g.en),
        bare: bareParts(g.en),
        parts: meaningParts(g.en),
      }),
    );
    const byPart = new Map<string, WordInfo[]>();
    for (const w of list) for (const p of w.parts) byPart.set(p, [...(byPart.get(p) ?? []), w]);
    infoCache.set(course, (info = { list, at: new Map(list.map((w, i) => [w.key, i])), byPart }));
  }
  return info;
}

/** Short enough, and with a clear enough meaning, to be asked for by itself. */
const canType = (w: WordInfo) => w.key.split(' ').length <= 3 && w.meaning.length <= 42 && !w.meaning.includes(' = ');

/** Other words taught so far with this meaning, in the same form. */
const sameMeaning = (course: Course, word: WordInfo) => [...new Set(word.parts.flatMap((p) => wordInfo(course).byPart.get(p) ?? []).filter((w) => w !== word && w.unit <= word.unit).map((w) => w.key))];

/** Can this word be asked for by itself, in writing? */
export const writable = (course: Course, key: string): boolean => {
  const { list, at } = wordInfo(course);
  return canType(list[at.get(key)!]);
};

/** An exercise on a single word: what it means, which word it is, or how to write it. */
export function wordExercise(course: Course, key: string, task: WordTask, n: number, rng: Rng): Exercise {
  const { list, at } = wordInfo(course);
  const word = list[at.get(key)!];
  const { meaning } = word;
  const base = { id: `word-${n}`, reviewed: true };

  if (task === 'type' && canType(word)) {
    return { ...base, type: 'type', direction: 'to-sr', prompt: meaning, accepted: [key, ...sameMeaning(course, word)].map(written), instruction: 'Write this in Serbian' };
  }

  // Wrong options: the words easily mixed up with it.
  const wrong = wrongOptions(course, wordIndex(course).at.get(key)!, rng).filter((w) => w.meaning !== meaning);
  if (task === 'meaning') {
    const options = shuffle([...new Set([meaning, ...wrong.map((w) => w.meaning)])].slice(0, 4), rng);
    return { ...base, type: 'choice', instruction: 'What does it mean?', question: written(key), optionsLang: 'en', options, correct: options.indexOf(meaning) };
  }
  const options = shuffle([key, ...wrong.slice(0, 3).map((w) => w.key)].map(written), rng);
  return { ...base, type: 'choice', instruction: 'Which one means this?', question: `“${meaning}”`, optionsLang: 'sr', options, correct: options.indexOf(written(key)) };
}

// ---------- Whole sentences to translate ----------

const wordCount = (text: string) => text.split(/\s+/).length;

/** Whole sentences to translate in every round of a word lesson, at least. */
export const TRANSLATIONS = 3;

/** A whole sentence to translate, one way or the other. */
export const isTranslation = (ex: Exercise): ex is Extract<Exercise, { type: 'tiles' | 'type' }> =>
  (ex.type === 'tiles' || ex.type === 'type') && wordCount(ex.prompt) > 1 && wordCount(ex.accepted[0]) > 1;

/** The Serbian sentence of a translation or listening exercise. */
export function sentenceOf(ex: Exercise): string | undefined {
  if (ex.type === 'listen') return ex.text;
  if (ex.type === 'tiles' || ex.type === 'type') return ex.direction === 'to-sr' ? ex.accepted[0] : ex.prompt;
  return undefined;
}

/** Longer sentences stay in tiles: typing them on a phone is no exercise in Serbian. */
const TYPED_WORDS = 6;

/** A sentence of tiles, or a gap with choices, to write from memory instead. */
export function typed(ex: Exercise, rng: Rng): Exercise {
  if (ex.type === 'tiles' && ex.direction === 'to-sr' && wordCount(ex.accepted[0]) <= TYPED_WORDS) {
    const { distractors: _, ...rest } = ex;
    return { ...rest, type: 'type', direction: 'to-sr' };
  }
  return ex.type === 'fill' && ex.options ? harder(ex, new Set(), () => false, rng) : ex;
}

/** Little words that would fit into many a sentence: as extra tiles they could make a second right answer. */
const LOOSE = new Set(
  "a an the this that these those it he she they we you i and but or so very really just too also now then here there not no yes please well all some any still already again always often to of in on at for with from my your his her our their is are was were be do does did can will one it's he's she's they're we're you're i'm".split(' '),
);

/**
 * A listening sentence turned into one to translate: Serbian to read and hear, English tiles.
 * Only this way round, because the English comes from the course and its tiles leave one order,
 * while a Serbian answer could be right in several.
 */
export function toTranslate(ex: Exercise, unit: Unit, rng: Rng): Exercise | null {
  if (ex.type !== 'listen' || wordCount(ex.text) < 2) return null;
  const answer = tileWords(ex.translation);
  if (answer.length < 3 || answer.length > 10 || /[()=/…]/.test(ex.translation)) return null;
  const used = new Set(answer.map((w) => w.toLowerCase()));
  const others = unit.lessons.flatMap((l) => l.exercises.flatMap((e) => (e.type === 'listen' ? tileWords(e.translation) : [])));
  const extra = [...new Set(others)].filter((w) => /^\p{Ll}[\p{Ll}'’-]+$/u.test(w) && !used.has(w) && !LOOSE.has(w));
  return {
    id: ex.id,
    reviewed: ex.reviewed,
    grammar: ex.grammar,
    note: ex.note,
    type: 'tiles',
    direction: 'to-en',
    prompt: ex.text,
    accepted: [ex.translation],
    distractors: shuffle(extra, rng).slice(0, 2),
  };
}

/** Round 1 of a lesson that only listens: some of its sentences are translated instead. */
export function withTranslations(exercises: readonly Exercise[], unit: Unit, rng: Rng): Exercise[] {
  const out = [...exercises];
  const known = new Set(out.filter(isTranslation).map(sentenceOf));
  let missing = TRANSLATIONS - known.size;
  // From the end: the first sentences are heard before any is translated.
  for (let i = out.length - 1; i > 0 && missing > 0; i -= 2) {
    const ex = known.has(sentenceOf(out[i])) ? null : toTranslate(out[i], unit, rng);
    if (!ex) {
      i++; // try the one before it
      continue;
    }
    known.add(sentenceOf(out[i]));
    out[i] = ex;
    missing--;
  }
  return out;
}

// ---------- Harder versions of a lesson's sentences ----------

/** Takes a word out of a sentence, to be typed from memory; a wanted word if there is one. */
export function gapped(ex: Exercise, sentence: string, translation: string, wanted: Set<string>, has: (k: string) => boolean, rng: Rng): Exercise | null {
  const pieces = segment(sentence, has);
  const usable = pieces.filter((p) => p.key && p.key.length >= 3 && p.key.split(' ').length <= 3);
  if (pieces.length < 2 || !usable.length) return null;
  const wantedPieces = usable.filter((p) => wanted.has(p.key!));
  const [target] = shuffle(wantedPieces.length ? wantedPieces : usable, rng);
  if (target.text.length === sentence.replace(/[.!?…]/g, '').trim().length) return null; // the whole sentence
  const text = pieces.map((p) => (p === target ? GAP : p.text)).join('');
  return {
    id: ex.id,
    reviewed: ex.reviewed,
    grammar: ex.grammar,
    note: ex.note,
    type: 'fill',
    text,
    translation,
    accepted: [target.text],
    instruction: 'Type the missing word',
    hint: `Starts with “${target.text.slice(0, 1)}”, ${target.text.length} letters`,
  };
}

/** The same sentence, asked for in a harder way: from picking to typing, from reading to listening. */
export function harder(ex: Exercise, wanted: Set<string>, has: (k: string) => boolean, rng: Rng): Exercise {
  const dictation = (text: string, translation: string): Exercise => ({
    id: ex.id,
    reviewed: ex.reviewed,
    grammar: ex.grammar,
    note: ex.note,
    type: 'listen',
    text,
    translation,
    answer: 'type',
  });
  const hearOrFill = (text: string, translation: string): Exercise => {
    const fill = translation ? gapped(ex, text, translation, wanted, has, rng) : null;
    if (wordCount(text) <= 7 && (!fill || rng() < 0.45)) return dictation(text, translation);
    return fill ?? ex;
  };
  switch (ex.type) {
    case 'listen':
      return hearOrFill(ex.text, ex.translation);
    case 'tiles':
      return ex.direction === 'to-sr' ? (gapped(ex, ex.accepted[0], ex.prompt, wanted, has, rng) ?? ex) : hearOrFill(ex.prompt, ex.accepted[0]);
    case 'type':
      return ex.direction === 'to-sr' ? ex : hearOrFill(ex.prompt, ex.accepted[0]);
    case 'fill':
      // Typed instead of picked; the choices are one tap away.
      return ex.options ? { ...ex, options: undefined, hint: `One of these: ${shuffle(ex.options, rng).join(', ')}` } : ex;
    default:
      return ex;
  }
}

/**
 * The right reply of a conversation with a word to write, instead of picking the reply: the word
 * that a wrong reply gets wrong, if there is one ("Dobar je" for "Dobra je"), and its meaning.
 */
export function replied(course: Course, ex: Extract<Exercise, { type: 'dialogue' }>, wanted: Set<string>, has: (k: string) => boolean, rng: Rng): Extract<Exercise, { type: 'fill' }> | null {
  const { list, at } = wordInfo(course);
  const pieces = segment(ex.options[ex.correct], has);
  const words = (text: string) => new Set(keysIn(text, has).flatMap((k) => [k, ...k.split(' ')]));
  const said = words(ex.options[ex.correct]);
  // The wrong reply most like the right one.
  const near = ex.options
    .filter((_, i) => i !== ex.correct && !ex.alsoCorrect?.includes(i))
    .map(words)
    .map((w) => ({ w, shared: [...w].filter((k) => said.has(k)).length }))
    .sort((a, b) => b.shared - a.shared)[0];
  const usable = pieces.flatMap((p, i) => {
    const word = p.key && p.key.length >= 3 ? list[at.get(p.key) ?? -1] : undefined;
    // Not a name ("Marka" is also "brand"), nor the little words whose meaning is only a label.
    const name = /^\p{Lu}/u.test(p.text) && (Object.values(course.characters).some((c) => c.name === p.text) || (i > 0 && !/[.!?…:]\s*$/.test(pieces[i - 1].text)));
    return word && !name && canType(word) && !/short form|sister|\bname\b/.test(word.meaning) ? [{ p, word, score: (near?.shared && !near.w.has(word.key) ? 2 : 0) + (wanted.has(word.key) ? 1 : 0) }] : [];
  });
  const [best] = shuffle(usable, rng).sort((a, b) => b.score - a.score);
  if (!best) return null;
  const { p: target, word } = best;
  return {
    id: ex.id,
    reviewed: ex.reviewed,
    grammar: ex.grammar,
    note: ex.note,
    type: 'fill',
    text: pieces.map((p) => (p === target ? GAP : p.text)).join(''),
    translation: `Missing: “${word.meaning}”`,
    accepted: [target.text, ...sameMeaning(course, word).map(written)],
    hint: `Starts with “${target.text.slice(0, 1)}”, ${target.text.length} letters`,
  };
}
