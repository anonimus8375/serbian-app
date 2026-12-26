// What else counts as right, besides the answers written in the lessons. Compiled from
// content/answers.txt, which explains the format; used by engine/serbian.ts and english.ts.
import { z } from 'zod';

const Text = z.string().min(1);

export const Answers = z.strictObject({
  /** Serbian words and phrases that can stand for each other in any sentence. */
  same: z.array(z.array(Text).min(2)),
  sameEnglish: z.array(z.array(Text).min(2)),
  /** Adjectives and nouns a man and a woman say differently about themselves. */
  gender: z.array(z.tuple([Text, Text])),
  /** Imperatives to a friend; "-te" makes them polite. */
  imperatives: z.array(Text),
  /** English prompt → other right translations. */
  sentences: z.record(Text, z.array(Text).min(1)),
  /** English prompt → translations waiting for the native reviewer: not wrong, not yet right. */
  toReview: z.record(Text, z.array(Text).min(1)),
});
export type Answers = z.infer<typeof Answers>;

export const NO_ANSWERS: Answers = { same: [], sameEnglish: [], gender: [], imperatives: [], sentences: {}, toReview: {} };
