// New words come a few at a time. Before a sentence uses more than it can explain by itself,
// its new words are shown on a card of their own. A conversation is never cut in pieces: its words
// come first, card by card, with a sentence to put together in between. What is marked in yellow is decided in firstseen.ts.
import type { Course } from '../content/course.ts';
import type { Exercise } from '../content/schema.ts';
import { taughtTexts } from '../content/texts.ts';
import { written } from '../content/names.ts';
import { itemKey, isWordItem, type Progress } from '../progress/progress.ts';
import { keysIn } from './gloss.ts';
import { wordIndex } from './nearmiss.ts';
import { toTranslate } from './rounds.ts';
import type { SessionStep } from './session.ts';

/** New words shown together. */
export const NEW_AT_ONCE = 4;
/** New words a sentence may bring by itself, when it only has to be understood. */
export const NEW_IN_SENTENCE = 1;
/** New words and phrases in a whole lesson: the validator refuses more (scripts/new-words.ts). */
export const MAX_NEW = 10;

/** Which words are really new to this learner: not another form of a word already met. */
export function newWordTest(course: Course, progress: Progress) {
  const { at } = wordIndex(course);
  const keys = new Set(Object.keys(progress.cards).filter(isWordItem).map(itemKey));
  const families = new Set<string>();
  const learn = (key: string) => {
    keys.add(key);
    const w = at.get(key);
    if (w && !w.chunk) families.add(w.family);
  };
  [...keys].forEach(learn);
  const known = (key: string) => keys.has(key) || families.has(at.get(key)?.family ?? key);
  /** `soon`: families on their way in, just before this word. */
  const isNew = (key: string, soon?: ReadonlySet<string>) => {
    const w = at.get(key);
    if (!w || keys.has(key)) return false;
    if (!w.chunk) return !families.has(w.family);
    // "u školi" is nothing new after "u" and "škola"; "svaka čast" is.
    return w.pos === 'phrase' || key.split(' ').some((part) => at.has(part) && !known(part) && !soon?.has(at.get(part)!.family));
  };
  return { isNew, learn };
}

/** Exercises where you must produce the word, or know it already, to have a chance. */
const needsWords = (ex: Exercise) =>
  ex.type === 'match' ||
  ex.type === 'roleplay' ||
  ((ex.type === 'tiles' || ex.type === 'type') && ex.direction === 'to-sr') ||
  (ex.type === 'listen' && ex.answer === 'type') ||
  (ex.type === 'fill' && !ex.options);

export function pace(course: Course, steps: readonly SessionStep[], progress: Progress, unit: string, itemsIn: (ex: Exercise) => string[], rng: () => number = Math.random): SessionStep[] {
  const { isNew, learn } = newWordTest(course, progress);
  const { at } = wordIndex(course);
  const has = (k: string) => (course.glossary.get(k)?.unit ?? 'z') <= unit;
  const out: SessionStep[] = [];
  /** Shown on a card, not yet used in a sentence. */
  const waiting = new Set<string>();
  /** One of each: "glasao" and "glasam" are a single new word. */
  const newIn = (texts: string[]) => {
    const families = new Set<string>();
    return [...new Set(texts.flatMap((t) => keysIn(t, has)))].filter((k) => {
      if (!isNew(k, families)) return false;
      const w = at.get(k)!;
      const family = w.chunk ? k : w.family;
      return !families.has(family) && !!families.add(family);
    });
  };

  /** Five words make two cards of 3 and 2, not of 4 and 1. */
  const onCards = (keys: string[]) => {
    const cards = Math.ceil(keys.length / NEW_AT_ONCE);
    return Array.from({ length: cards }, (_, i) => keys.slice(Math.ceil((i * keys.length) / cards), Math.ceil(((i + 1) * keys.length) / cards)));
  };
  /** A line of the conversation as a sentence to translate. */
  const sentence = (line: { text: string; translation: string }, i: number) =>
    toTranslate({ id: `try-${i}`, type: 'listen', reviewed: true, text: line.text, translation: line.translation, answer: 'type' }, course.units.find((u) => u.id === unit)!, rng);

  const meet = (keys: string[], from: SessionStep) => {
    for (const some of onCards(keys)) {
      const ex: Exercise = { id: `new-${out.length}`, type: 'match', reviewed: true, instruction: some.length > 1 ? 'Meet the new words' : 'Meet a new word', pairs: some.map((k) => [written(k), course.glossary.get(k)!.en]) };
      out.push({ key: `${from.key}/new${out.length}`, ex, lessonId: from.lessonId, unitId: from.unitId, targets: [], meet: true, fresh: some });
      some.forEach((k) => {
        learn(k);
        waiting.add(k);
      });
    }
  };
  /** Adds the step, with the words this is the first sentence for. */
  const use = (s: SessionStep, texts: string[], own: string[]) => {
    const fresh = [...new Set([...own, ...texts.flatMap((t) => keysIn(t, has)).filter((k) => waiting.has(k))])];
    fresh.forEach((k) => {
      learn(k);
      waiting.delete(k);
    });
    out.push(fresh.length ? { ...s, fresh } : s);
  };

  steps.forEach((s, n) => {
    const { ex } = s;
    if (s.recycled) return void out.push(s);
    if (ex.type === 'conversation') {
      const texts = ex.lines.map((l) => l.text);
      const words = newIn(texts);
      const cards = onCards(words);
      const tried = new Set<string>();
      cards.forEach((some, i) => {
        meet(some, { ...s, key: `${s.key}/${i}` });
        if (i === cards.length - 1) return;
        // Before the next card, a sentence to put together with the words of this one.
        const line = ex.lines.find((l) => !tried.has(l.text) && !newIn([l.text]).length && keysIn(l.text, has).some((k) => some.includes(k)) && sentence(l, i));
        if (!line) return;
        tried.add(line.text);
        const task = sentence(line, i)!;
        use({ ...s, key: `${s.key}/try${i}`, ex: task, targets: itemsIn(task) }, [line.text], []);
      });
      use(s, texts, []);
      return;
    }
    const texts = taughtTexts(ex);
    const own = newIn(texts);
    if (own.length > NEW_IN_SENTENCE || (own.length && needsWords(ex))) {
      const words = [...own];
      // Room left on the card: the new words of the next exercises, if they fit whole.
      for (const next of steps.slice(n + 1)) {
        if (words.length >= NEW_AT_ONCE) break;
        if (next.recycled) continue;
        const more = newIn(taughtTexts(next.ex)).filter((k) => !words.includes(k));
        if (words.length + more.length > NEW_AT_ONCE) break;
        words.push(...more);
      }
      meet(words, s);
      use(s, texts, []);
    } else use(s, texts, own);
  });
  return out;
}
