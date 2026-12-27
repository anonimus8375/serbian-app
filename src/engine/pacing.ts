// New words come a few at a time. Before a sentence uses more than it can explain by itself,
// its new words are shown on a card of their own, and a long opening conversation is told
// in parts, each with its own few words. What is marked in yellow is decided in firstseen.ts.
import type { Course } from '../content/course.ts';
import type { Exercise } from '../content/schema.ts';
import { taughtTexts } from '../content/texts.ts';
import { written } from '../content/names.ts';
import { itemKey, isWordItem, type Progress } from '../progress/progress.ts';
import { keysIn } from './gloss.ts';
import { wordIndex } from './nearmiss.ts';
import type { SessionStep } from './session.ts';

/** New words shown together, and new words in one part of a conversation. */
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
  const isNew = (key: string) => {
    const w = at.get(key);
    if (!w || keys.has(key)) return false;
    if (!w.chunk) return !families.has(w.family);
    // "u školi" is nothing new after "u" and "škola"; "svaka čast" is.
    return w.pos === 'phrase' || key.split(' ').some((part) => at.has(part) && !known(part));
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

export function pace(course: Course, steps: readonly SessionStep[], progress: Progress, unit: string, itemsIn: (ex: Exercise) => string[]): SessionStep[] {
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
      if (!isNew(k)) return false;
      const w = at.get(k)!;
      const family = w.chunk ? k : w.family;
      return !families.has(family) && !!families.add(family);
    });
  };

  const meet = (keys: string[], from: SessionStep) => {
    // Five words make two cards of 3 and 2, not of 4 and 1.
    const cards = Math.ceil(keys.length / NEW_AT_ONCE);
    for (let i = 0; i < cards; i++) {
      const some = keys.slice(Math.ceil((i * keys.length) / cards), Math.ceil(((i + 1) * keys.length) / cards));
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
      const parts: (typeof ex.lines)[] = [[]];
      let count = 0;
      const seen = new Set<string>();
      ex.lines.forEach((line, i) => {
        const more = newIn([line.text]).filter((k) => !seen.has(k));
        const part = parts[parts.length - 1];
        // Two lines at least make a conversation, unless the first alone is full of new words.
        const full = count + more.length > NEW_AT_ONCE + (part.length < 2 ? 1 : 0);
        if (part.length && full && (i < ex.lines.length - 1 || count + more.length > NEW_AT_ONCE + 1)) {
          parts.push([]);
          count = 0;
        }
        parts[parts.length - 1].push(line);
        more.forEach((k) => seen.add(k));
        count += more.length;
      });
      parts.forEach((lines, i) => {
        const texts = lines.map((l) => l.text);
        const words = newIn(texts);
        if (words.length) meet(words, { ...s, key: `${s.key}/${i}` });
        const part: Exercise = { ...ex, lines, instruction: i ? 'The conversation goes on' : ex.instruction };
        use({ ...s, key: i ? `${s.key}/part${i}` : s.key, ex: part, targets: parts.length > 1 ? itemsIn(part) : s.targets }, texts, []);
      });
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
