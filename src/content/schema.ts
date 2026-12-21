// Content schema. Phase 1 skeleton: it fixes the parts every item needs
// (stable ids, the `reviewed` flag, unit/level structure, vocabulary fields).
// Exercise payloads are typed in phase 3, together with the exercise engine.
// Changes to this file need the project owner's approval (see CLAUDE.md).
import { z } from 'zod';

export const LEVELS = ['a1', 'a2', 'b1', 'b2'] as const;
export const Level = z.enum(LEVELS);

/** Ids are lowercase, dash-separated, stable forever (progress is keyed by them). */
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ids use a-z, 0-9 and dashes');

export const UnitId = z.string().regex(/^(a1|a2|b1|b2)-\d{2}$/, 'unit ids look like a1-01');

export const PartOfSpeech = z.enum([
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'numeral',
  'preposition',
  'conjunction',
  'particle',
  'interjection',
  'phrase',
]);

export const VocabEntry = z.strictObject({
  id: Id,
  /** Dictionary form, Latin script, with diacritics. */
  lemma: z.string().min(1),
  english: z.string().min(1),
  pos: PartOfSpeech,
  gender: z.enum(['m', 'f', 'n']).optional(),
  /** Aspect partner, for verbs. */
  aspect: z.enum(['perfective', 'imperfective', 'biaspectual']).optional(),
  /** Key forms, e.g. { "gen-sg": "stola", "1sg": "radim" }. */
  forms: z.record(z.string(), z.string()).optional(),
  /** Approximate spoken-frequency rank (1 = most frequent). */
  rank: z.number().int().positive().optional(),
  /** Unit where the word is first taught. */
  unit: UnitId,
  register: z.enum(['neutral', 'informal', 'formal']).optional(),
  notes: z.string().optional(),
  reviewed: z.boolean(),
});

export const Vocab = z.array(VocabEntry);

/** Exercises are loosely typed until phase 3 defines each exercise type. */
export const Exercise = z.looseObject({
  id: Id,
  type: z.string().min(1),
  reviewed: z.boolean(),
});

export const Lesson = z.strictObject({
  id: Id,
  title: z.string().min(1),
  reviewed: z.boolean(),
  exercises: z.array(Exercise),
});

export const Unit = z.strictObject({
  id: UnitId,
  level: Level,
  title: z.string().min(1),
  /** Conversation situation the unit builds towards. */
  situation: z.string().min(1),
  reviewed: z.boolean(),
  lessons: z.array(Lesson),
});

export type VocabEntry = z.infer<typeof VocabEntry>;
export type Unit = z.infer<typeof Unit>;
