// Look-backs: every grammar card comes back in later units. Which sentence, where, and which
// word is left out is worked out when the content is compiled (scripts/spiral-source.ts).

/** Lesson → its look-backs, each "card lesson/exercise word base": see parseLookBack. */
export type SpiralFile = Record<string, string[]>;

/**
 * Unit → sentences of earlier units that hold words no unit in between or after uses again
 * (scripts/returns-source.ts): "lesson/exercise", or "lesson/exercise word base" with that word left out.
 */
export type ReturnsFile = Record<string, string[]>;

export interface LookBack {
  /** None when it is for a word. */
  card?: string;
  /** Word lesson (for a word: unit) that brings it back. */
  host: string;
  /** Exercise the sentence comes from. */
  lesson: string;
  ex: string;
  /** Which word of the sentence to leave out, from 0; without it the exercise is asked as it is. */
  gap?: number;
  /** Dictionary form of that word, shown so that only the form is asked for. */
  base?: string;
}

export function parseLookBack(host: string, line: string): LookBack {
  const [card, from, gap, base] = line.split(' ');
  const [lesson, ex] = from.split('/');
  return { card, host, lesson, ex, ...(gap && { gap: Number(gap) }), ...(base && { base }) };
}

export function parseReturn(host: string, line: string): LookBack {
  const { card: _, ...back } = parseLookBack(host, ` ${line}`);
  return back;
}

const WORD = /[\p{L}\d]+(?:['’]\p{L}+)*/gu;

/** The words of a sentence and where each one starts. */
export const wordsAt = (sentence: string): { text: string; at: number }[] => [...sentence.matchAll(WORD)].map((m) => ({ text: m[0], at: m.index }));
