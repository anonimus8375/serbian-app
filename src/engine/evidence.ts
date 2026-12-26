// What an answer says about each word in it. A sentence with one wrong ending shows that
// one word is shaky, not all of them; a word looked up is not yet known; a sentence put
// together from tiles proves less than one written from memory.
import type { Course } from '../content/course.ts';
import { itemKey, isWordItem, wordItem, type ItemResult } from '../progress/progress.ts';
import type { Recall } from '../progress/srs.ts';
import { foldDiacritics, normalize } from './answer.ts';
import type { Feedback } from './evaluate.ts';
import { glossKey, keysIn } from './gloss.ts';
import { stems, wordIndex, type Word } from './nearmiss.ts';
import type { SessionStep } from './session.ts';

/** Help taken before answering. */
export interface Help {
  /** Words whose meaning was looked up (Serbian, as in the glossary). */
  words: ReadonlySet<string>;
  /** The hint, the grammar card or the translation was opened. */
  hint: boolean;
}

export const NO_HELP: Help = { words: new Set(), hint: false };

export interface Outcome {
  feedback: Pick<Feedback, 'correct' | 'unsure' | 'order' | 'another'>;
  /** The answer given, for exercises with one answer. */
  answer?: string;
  /** Matching: the Serbian words that were paired wrong. */
  missed?: readonly string[];
}

/** A wrong sentence marks at most this many words as forgotten. */
const MOST_MISSED = 2;

const RANK: Recall[] = ['seen', 'related', 'recognised', 'built', 'recalled'];

/** Several exercises of one lesson with the same word: the mistake counts, then the help, then the best answer. */
export function combine(a: Recall | undefined, b: Recall): Recall {
  if (!a) return b;
  if (a === 'missed' || b === 'missed') return 'missed';
  if (a === 'helped' || b === 'helped') return 'helped';
  return RANK.indexOf(a) >= RANK.indexOf(b) ? a : b;
}

const fold = (text: string) => foldDiacritics(normalize(text)).replaceAll('dj', 'd');
const wordsOf = (text: string) => fold(text).split(' ').filter(Boolean);

/** One letter off ("kaffa"): a slip of the finger, not a word forgotten. */
function slip(a: string, b: string): boolean {
  if (a === b || Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i] && i < a.length) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return ra.slice(1) === rb.slice(1) || ra === rb.slice(1) || ra.slice(1) === rb || (ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}

export function evidence(course: Course, step: SessionStep, outcome: Outcome, help: Help = NO_HELP, lapses: (id: string) => number = () => 0): ItemResult[] {
  const { ex, targets } = step;
  const { correct, unsure, order, another } = outcome.feedback;
  const result = new Map<string, Recall>(targets.map((id) => [id, 'seen']));
  const words = targets.filter(isWordItem);
  const patterns = targets.filter((id) => !isWordItem(id));
  const set = (ids: readonly string[], how: Recall) => ids.forEach((id) => result.set(id, how));
  const has = (k: string) => course.glossary.has(k);
  /** The targets a text contains. */
  const inText = (text: string) => {
    const keys = new Set(keysIn(text, has).flatMap((k) => [k, ...k.split(' ')]));
    return words.filter((id) => keys.has(itemKey(id)));
  };
  // Several words missing: the ones forgotten before are the likeliest, then the newest.
  const miss = (ids: readonly string[]) => set([...ids].sort((a, b) => lapses(b) - lapses(a)).slice(0, MOST_MISSED), 'missed');

  if (unsure || ex.type === 'conversation' || ex.type === 'passage' || step.meet) return done();

  switch (ex.type) {
    case 'match': {
      const missed = new Set(outcome.missed?.map(glossKey));
      for (const id of words) result.set(id, missed.has(itemKey(id)) ? 'missed' : 'recognised');
      break;
    }
    case 'choice': {
      // A question about one word, or about a rule.
      if (step.recall || targets.length === 1) set(targets, correct ? 'recognised' : 'missed');
      else if (correct) set(targets, 'recognised');
      else set(patterns, 'missed');
      if (correct) set(patterns, 'built');
      break;
    }
    case 'aspect':
      set(inText(ex.options[ex.correct]), correct ? 'recognised' : 'missed');
      set(patterns, correct ? 'built' : 'missed');
      break;
    case 'fill': {
      // Only the gap was asked: the rest of the sentence was there to read.
      const gap = inText(ex.accepted[0]);
      set(gap, correct ? (ex.options ? 'recognised' : another ? 'seen' : 'recalled') : 'missed');
      set(patterns, correct ? (ex.options ? 'built' : 'recalled') : 'missed');
      break;
    }
    case 'roleplay':
      if (correct) set(words, 'recognised');
      break;
    case 'dialogue':
      if (ex.buildWith) written(ex.options[ex.correct], 'built');
      else if (correct) set([...words, ...patterns], 'recognised');
      // A wrong reply: the conversation was misread, which says nothing about one word in it.
      break;
    case 'listen':
      if (ex.answer === 'type') written(ex.text, 'built');
      else if (correct) set([...words, ...patterns], 'recognised');
      else {
        const picked = new Set(wordsOf(outcome.answer ?? ''));
        const misheard = inText(ex.text).filter((id) => wordsOf(itemKey(id)).some((w) => !picked.has(w)));
        if (misheard.length <= MOST_MISSED) set(misheard, 'missed');
      }
      break;
    case 'tiles':
    case 'type': {
      const how: Recall = ex.type === 'tiles' ? 'built' : 'recalled';
      if (ex.direction === 'to-sr') written(ex.accepted[0], how);
      else understood(ex.accepted[0], ex.type === 'tiles' ? 'recognised' : 'built');
    }
  }
  return done();

  /** Serbian written or put together: each word is there or it isn't. */
  function written(expected: string, how: Recall) {
    if (correct) set(patterns, how);
    const given = wordsOf(outcome.answer ?? '');
    const there = new Set(given);
    const index = wordIndex(course);
    const missing: string[] = [];
    const asked = new Set([...inText(expected), ...Object.keys(step.as ?? {})]);
    for (const id of words) {
      const parts = wordsOf(step.as?.[id] ?? itemKey(id));
      if (parts.every((w) => there.has(w))) result.set(id, how);
      // One word asked, another with the same meaning given: right, but it isn't this one.
      else if (correct && targets.length === 1) result.set(id, 'recognised');
      else if (!correct && !order && asked.has(id)) {
        const typo = parts.every((w) => there.has(w) || given.some((g) => slip(g, w) && !index.at.has(g)));
        if (typo) result.set(id, 'helped');
        else missing.push(id);
      }
    }
    // "Kako se zoveš" is missing when only "zoveš" is: the word says it more exactly.
    const single = missing.filter((id) => !itemKey(id).includes(' '));
    const chunks = missing.filter((id) => itemKey(id).includes(' ') && !single.some((s) => itemKey(id).split(' ').includes(itemKey(s))));
    miss([...single, ...chunks]);
    // The right word in the wrong form: the rule is what went wrong.
    if (!correct && missing.some((id) => otherForm(index.at.get(itemKey(id)), there))) set(patterns, 'missed');
  }

  function otherForm(word: Word | undefined, there: Set<string>): boolean {
    if (!word) return false;
    return (wordIndex(course).families.get(word.family) ?? []).some((w) => w !== word && there.has(fold(w.key)));
  }

  /** Serbian put into English: a word was missed when its meaning is missing. */
  function understood(expected: string, how: Recall) {
    if (correct) {
      set(words, how);
      return set(patterns, 'recognised');
    }
    const [want, got] = [stems(expected), stems(outcome.answer ?? '')];
    const missing: string[] = [];
    for (const id of words) {
      const meaning = [...(wordIndex(course).at.get(itemKey(id))?.stems ?? [])].filter((s) => want.has(s));
      if (!meaning.length) continue;
      if (meaning.some((s) => got.has(s))) result.set(id, how);
      else missing.push(id);
    }
    miss(missing);
  }

  function done(): ItemResult[] {
    const { at, families } = wordIndex(course);
    // Looking up "firma" gives away "firmi" and "u jednoj firmi" too; little words ("u", "je") give nothing away.
    const family = (w: string) => at.get(w)?.family ?? w;
    const parts = (key: string) => key.split(' ').filter((w) => w.length > 2);
    const looked = new Set([...help.words].flatMap((k) => parts(k).map(family)));
    const helped = (id: string) => {
      if (isWordItem(id) && (help.words.has(itemKey(id)) || parts(itemKey(id)).some((w) => looked.has(family(w))))) return true;
      if (!help.hint) return false;
      return ex.type !== 'fill' || !isWordItem(id) || inText(ex.accepted[0]).includes(id);
    };
    const items = [...result].map(([id, how]): ItemResult => ({ id, how: how !== 'missed' && how !== 'seen' && helped(id) ? 'helped' : how }));
    // Writing a word keeps its other forms alive too, and a phrase the words in it.
    const related = new Set<string>();
    for (const { id, how } of items) {
      if (!isWordItem(id) || (how !== 'recalled' && how !== 'built')) continue;
      const key = itemKey(id);
      for (const part of key.split(' ')) {
        if (part !== key) related.add(wordItem(part));
        const word = at.get(part);
        for (const w of (word && families.get(word.family)) ?? []) related.add(wordItem(w.key));
      }
    }
    return [...items, ...[...related].filter((id) => !result.has(id)).map((id): ItemResult => ({ id, how: 'related' }))];
  }
}
