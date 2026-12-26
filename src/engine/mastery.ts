// How well the words met so far are known, counted honestly: by dictionary word, not by form.
import type { Course } from '../content/course.ts';
import { isWordItem, itemKey, type Progress } from '../progress/progress.ts';
import { mastery, type Mastery } from '../progress/srs.ts';
import { wordIndex } from './nearmiss.ts';

export type Tally = Record<Mastery, number>;
const RANK: Mastery[] = ['seen', 'learning', 'mastered'];

/** Words and phrases met, by how well they are known. The forms of a word (šuma, šumu) are one word: its best-known form counts. */
export function wordTally(course: Course, progress: Progress): { words: Tally; phrases: Tally } {
  const { at } = wordIndex(course);
  const words = new Map<string, Mastery>();
  const phrases: Tally = { seen: 0, learning: 0, mastered: 0 };
  for (const [id, card] of Object.entries(progress.cards)) {
    const key = itemKey(id);
    if (!isWordItem(id) || !course.glossary.has(key)) continue;
    const state = mastery(card);
    if (key.includes(' ')) phrases[state]++;
    else {
      const word = at.get(key)?.family ?? key;
      const best = words.get(word);
      if (!best || RANK.indexOf(state) > RANK.indexOf(best)) words.set(word, state);
    }
  }
  const tally: Tally = { seen: 0, learning: 0, mastered: 0 };
  for (const state of words.values()) tally[state]++;
  return { words: tally, phrases };
}
