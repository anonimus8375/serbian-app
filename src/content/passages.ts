// Longer texts to listen to and read (content/passages/*.txt, compiled by scripts/passage-source.ts).
import { z } from 'zod';
import { PassageEx } from './schema.ts';

export const PassageFile = z.strictObject({
  /** By unit: a unit has one at most. */
  texts: z.record(z.string(), PassageEx),
  /** Forms no lesson uses → the word they belong to (as in practice.ts). */
  forms: z.record(z.string(), z.string()),
});
export type PassageFile = z.infer<typeof PassageFile>;

/** The line of a text that says this; the sentence may end sooner than in the text. */
export const lineWith = (p: PassageEx, sentence: string) => p.lines.find((l) => l.text.includes(sentence.replace(/[.!?…]+$/, '')));

/** Ends with . ! ? or …, maybe a closing quote, and something with a capital, a digit or an opening quote follows. */
const SENTENCE_END = /(?<=[.!?…][“”]?)\s+(?=[„]?[\p{Lu}\d])/u;

/** The sentences of a line, in order; joined with spaces they are the line again. */
export function sentencesOf(line: string): string[] {
  const out: string[] = [];
  for (const part of line.split(SENTENCE_END)) {
    // "P. S. I čepiće": initials belong to what follows them.
    if (out.length && /(^|\s)\p{Lu}\.$/u.test(out[out.length - 1])) out[out.length - 1] += ` ${part}`;
    else out.push(part);
  }
  return out;
}

export const NO_PASSAGES: PassageFile = { texts: {}, forms: {} };

/** Under this id a text is saved as done. */
export const passageId = (unitId: string) => `${unitId}-text`;
