// New sentences for words and grammar learned long ago (content/practice/*.txt, compiled by
// scripts/practice-source.ts). They belong to no lesson of their own: a word lesson brings
// some of them from its second round on, and so do unit reviews and the daily review.
import { z } from 'zod';
import type { Exercise } from './schema.ts';

const Text = z.string().min(1);

export const PracticeItem = z.strictObject({
  id: z.string().regex(/^[ab]\d-\d\d-p\d+$/),
  /** The word lesson that brings it: all its words are known by then. */
  host: Text,
  /** reuse: a sentence to translate; tell: a situation; ask: a question to answer; change: a sentence to say another way. */
  kind: z.enum(['reuse', 'tell', 'ask', 'change']),
  /** What the Serbian means. */
  en: Text,
  /** The model answer, then others that are right. */
  sr: z.array(Text).min(1),
  /** The hint: older words the answer needs and the screen does not show, in their dictionary form. */
  words: z.array(Text),
  /** For words that no later unit uses: asked before the others, in the place of the sentence they were learned in. */
  back: z.literal(true).optional(),
  /** An earlier grammar card it practises. */
  card: Text.optional(),
  /** tell: the situation; ask: what to answer; change: what to change. */
  task: Text.optional(),
  /** ask: who asks what; change: the sentence to start from. */
  speaker: Text.optional(),
  line: Text.optional(),
  lineEn: Text.optional(),
});
export type PracticeItem = z.infer<typeof PracticeItem>;

export const PracticeFile = z.strictObject({
  /** By unit. */
  units: z.record(z.string(), z.array(PracticeItem)),
  /** Forms no lesson uses → the word they belong to: "šumom" → "šuma". */
  forms: z.record(z.string(), z.string()),
});
export type PracticeFile = z.infer<typeof PracticeFile>;

export const NO_PRACTICE: PracticeFile = { units: {}, forms: {} };

/** The same as an exercise: Serbian written from memory. */
export const practiceExercise = (p: PracticeItem): Extract<Exercise, { type: 'type' }> => ({
  id: p.id,
  type: 'type',
  direction: 'to-sr',
  prompt: p.en,
  accepted: p.sr,
  reviewed: true,
  ...(p.kind === 'tell' && { instruction: 'What do you say?' }),
  ...(p.kind === 'change' && { instruction: 'Change the sentence' }),
});
