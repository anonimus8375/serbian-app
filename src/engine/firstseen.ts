// Yellow means: the first time ever. A word is marked in one place only, the first where it is
// shown (its card, or its first sentence when it has no card), and never again: not later in the
// lesson, not in another form, not in a sentence after the phrase it came in, not after quitting halfway.
import type { Course } from '../content/course.ts';
import { isWordItem, itemKey, type Progress } from '../progress/progress.ts';
import { wordIndex, type Word } from './nearmiss.ts';
import { newWordTest } from './pacing.ts';

/** "I have", "we have", "(that) you had": the person says nothing about which word it is. */
const bareOf = (w: Word) => w.bare.map((b) => b.replace(/’/g, "'").replace(/^(i|you|he|she|it|we|they)('(m|re|s|ve|ll))? /, '').replace(/^(am|are|is|was|were|will|have|has|had|please) /, ''));
/** "Italian (man)" and "Italian (woman)" are two words, "my (masculine)" and "my (feminine)" one. */
const who = (w: Word) => /\bwoman\b|\bfemale\b/.test(w.label) ? 'f' : /\bman\b|\bmale\b/.test(w.label) ? 'm' : '';

/** Two forms of one word that the dictionary lists apart: same start, short endings, same English. */
export function sameWord(a: Word, b: Word): boolean {
  if (a.chunk || b.chunk) return false;
  const [short, long] = [Math.min(a.key.length, b.key.length), Math.max(a.key.length, b.key.length)];
  let start = 0;
  while (start < short && a.key[start] === b.key[start]) start++;
  if (start < Math.max(2, short - 3) || long - start > 4) return false;
  const [p, q] = [a.pos, b.pos];
  // "večera" is a dinner, "večeram" has one; an adjective and its adverb are one word here.
  if (p && q && p !== q && (p === 'noun' || q === 'noun' || p === 'verb' || q === 'verb')) return false;
  if ((p === 'noun' || q === 'noun') && who(a) && who(b) && who(a) !== who(b)) return false;
  const [x, y] = [bareOf(a), bareOf(b)];
  return x.some((m) => y.includes(m));
}

export interface Marker {
  /**
   * Is this word, in this place, shown for the first time ever? Asking again about the same place gives the same answer.
   * `card`: the word has a card to itself, which is news even after a phrase with that word in it.
   */
  first: (key: string, place: string, card?: boolean) => boolean;
}

/**
 * One for each session. `onFirst` is told every word as it is marked, to remember it.
 * `meanings`: words outside the course (in a longer text), where forms of one word share a meaning.
 */
export function firstSightings(course: Course, progress: Progress, onFirst: (key: string) => void, meanings: Record<string, string> = {}): Marker {
  const { at } = wordIndex(course);
  /** What was met: as words of their own, and with the words inside phrases too. */
  const memory = () => {
    const { isNew, learn } = newWordTest(course, { ...progress, cards: {} });
    const byStart = new Map<string, Word[]>();
    return {
      meet(key: string) {
        learn(key);
        const w = at.get(key);
        if (!w || w.chunk) return;
        const start = key.slice(0, 2);
        byStart.set(start, [...(byStart.get(start) ?? []), w]);
      },
      isNew: (key: string) => isNew(key) && !byStart.get(key.slice(0, 2))?.some((w) => sameWord(w, at.get(key)!)),
    };
  };
  const [own, all] = [memory(), memory()];
  const outside = new Set((progress.seen ?? []).filter((k) => !at.has(k)));
  const see = (key: string) => {
    for (const k of [key, ...(key in meanings ? Object.keys(meanings).filter((k) => meanings[k] === meanings[key]) : [])]) {
      if (!at.has(k)) outside.add(k);
      own.meet(k);
      all.meet(k);
    }
    // A phrase brings its words with it: after "dobro jutro", "jutro" in a sentence is no news.
    if (key.includes(' ')) key.split(' ').forEach(all.meet);
  };
  for (const id of Object.keys(progress.cards)) if (isWordItem(id)) see(itemKey(id));
  progress.seen?.forEach(see);

  const marked = new Map<string, string>();
  return {
    first(key, place, card) {
      const where = marked.get(key);
      if (where !== undefined) return where === place;
      if (at.has(key) ? !(card ? own : all).isNew(key) : outside.has(key)) return false;
      marked.set(key, place);
      see(key);
      onFirst(key);
      return true;
    },
  };
}
