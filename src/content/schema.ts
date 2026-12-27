// Content schema: units, lessons, exercises, grammar cards, characters, vocabulary.
// The exercise payloads were specified in phase 3 together with the engine; the
// per-unit glossary was approved in phase 2. Changes to this file need the project
// owner's approval (see CLAUDE.md).
import { z } from 'zod';

export const LEVELS = ['a1', 'a2', 'b1', 'b2'] as const;
export const Level = z.enum(LEVELS);

/** Ids are lowercase, dash-separated, stable forever (progress is keyed by them). */
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ids use a-z, 0-9 and dashes');

export const UnitId = z.string().regex(/^(a1|a2|b1|b2)-\d{2}$/, 'unit ids look like a1-01');

const Text = z.string().min(1);
/** A gap in a sentence is written as three underscores. */
const GAP = '___';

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
  lemma: Text,
  english: Text,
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

// ---------- Characters (content/characters.json) ----------

export const AVATAR_COLORS = ['purple', 'blue', 'orange', 'teal', 'red'] as const;

export const Character = z.strictObject({
  id: Id,
  /** Name shown above the speech bubble ("Una", "Konobar"). */
  name: Text,
  /** Picks the recorded voice: f = Sophie, m = Nicholas. */
  gender: z.enum(['f', 'm']),
  color: z.enum(AVATAR_COLORS),
  longHair: z.boolean().optional(),
  /** The name is a role ("Konobar"), not a proper name: it needs a glossary entry. */
  role: z.boolean().optional(),
  /** Who they are, for writers and the reviewer. */
  note: z.string().optional(),
});
export const Characters = z.array(Character);

// ---------- Exercises ----------

const base = {
  /** Unique within its lesson ("e1", "e2"…). */
  id: Id,
  reviewed: z.boolean(),
  /** Overrides the default instruction for the type ("Reply to Ana"). */
  instruction: z.string().optional(),
  /** Grammar card this exercise practises: shown the first time, reviewed later. */
  grammar: Id.optional(),
  /** Shown after the answer: why it is so. */
  note: z.string().optional(),
};

const Line = z.strictObject({ speaker: Id, text: Text, translation: Text });

/** Read and listen to a whole conversation, line by line. Not scored. */
export const ConversationEx = z.strictObject({ ...base, type: z.literal('conversation'), lines: z.array(Line).min(2) });

/** Someone speaks; pick (or build from tiles) the right reply. */
export const DialogueEx = z.strictObject({
  ...base,
  type: z.literal('dialogue'),
  speaker: Id,
  line: Text,
  translation: Text,
  options: z.array(Text).min(2).max(4),
  /** Index of the right option. */
  correct: z.number().int().min(0),
  /** Other options that are also right (index list), e.g. both "Zdravo!" and "Ćao!". */
  alsoCorrect: z.array(z.number().int().min(0)).optional(),
  /** Build the reply from tiles instead of picking it; these are the extra tiles. */
  buildWith: z.array(Text).optional(),
});

/** Build a translation from word tiles. */
export const TilesEx = z.strictObject({
  ...base,
  type: z.literal('tiles'),
  /** to-sr: English prompt, Serbian tiles. to-en: Serbian prompt (spoken), English tiles. */
  direction: z.enum(['to-sr', 'to-en']),
  prompt: Text,
  /** First one gives the tiles; others are also accepted. */
  accepted: z.array(Text).min(1),
  distractors: z.array(Text),
});

/** Type a translation. */
export const TypeEx = z.strictObject({
  ...base,
  type: z.literal('type'),
  direction: z.enum(['to-sr', 'to-en']),
  prompt: Text,
  accepted: z.array(Text).min(1),
});

/** Hear a phrase, then type it or pick it. */
export const ListenEx = z.strictObject({
  ...base,
  type: z.literal('listen'),
  text: Text,
  translation: Text,
  answer: z.enum(['type', 'pick']),
  /** For "pick": the choices, including `text`. */
  options: z.array(Text).optional(),
});

/** Match Serbian and English pairs. */
export const MatchEx = z.strictObject({
  ...base,
  type: z.literal('match'),
  pairs: z.array(z.tuple([Text, Text])).min(3).max(6),
});

/** Fill the gap (an ending, a word, a verb form): pick an option or type it. */
export const FillEx = z.strictObject({
  ...base,
  type: z.literal('fill'),
  /** Serbian sentence with ___ for the gap. */
  text: Text.refine((t) => t.includes(GAP), `must contain ${GAP}`),
  translation: Text,
  accepted: z.array(Text).min(1),
  /** When present the learner picks; otherwise types. Must include accepted[0]. */
  options: z.array(Text).optional(),
  /** A nudge shown on request, pointing at the rule. */
  hint: z.string().optional(),
});

/** Pick the perfective or imperfective verb for the context. */
export const AspectEx = z.strictObject({
  ...base,
  type: z.literal('aspect'),
  text: Text.refine((t) => t.includes(GAP), `must contain ${GAP}`),
  translation: Text,
  /** [imperfective, perfective] */
  options: z.tuple([Text, Text]),
  correct: z.union([z.literal(0), z.literal(1)]),
  why: Text,
});

/** A plain multiple-choice question (comprehension, meaning, usage). */
export const ChoiceEx = z.strictObject({
  ...base,
  type: z.literal('choice'),
  question: Text,
  /** Language of the options, for speech and hints. */
  optionsLang: z.enum(['sr', 'en']),
  options: z.array(Text).min(2).max(4),
  correct: z.number().int().min(0),
});

const RoleplayReply = z.strictObject({
  text: Text,
  /** Next node, or null when this reply ends the conversation. */
  next: Id.nullable(),
  /** Present when this reply is wrong: why (the learner then tries again). */
  wrong: z.string().optional(),
});

const RoleplayNode = z.strictObject({
  speaker: Id,
  line: Text,
  translation: Text,
  replies: z.array(RoleplayReply).min(2).max(4),
});

/** A scripted conversation with several valid paths. */
export const RoleplayEx = z.strictObject({
  ...base,
  type: z.literal('roleplay'),
  start: Id,
  nodes: z.record(Id, RoleplayNode),
});

/** What a question about a text asks for. */
export const PassageAsk = z.enum(['gist', 'detail', 'inference', 'tone', 'intent']);

const PassageQuestion = z.strictObject({
  ask: PassageAsk,
  /** Asked before the text is shown: answered by ear. */
  ear: z.literal(true).optional(),
  question: Text,
  /** The first one is right; the app shuffles them. */
  options: z.array(Text).min(3).max(4),
  /** Shown after the answer: why it is so. */
  why: Text,
  /** The sentences of the text that show it, as [line, sentence], both from 0: a clue before the answer, the proof after it. */
  at: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).min(1).max(3),
});

/**
 * A longer text to listen to, then read, with questions. Not part of a lesson: written in
 * content/passages, one for some units, and taken from the path or the library.
 */
export const PassageEx = z.strictObject({
  ...base,
  type: z.literal('passage'),
  title: Text,
  titleEn: Text,
  /** "Voice message", "Letter", "Radio"… */
  genre: Text,
  /** Who, where, when, in English: all the learner knows before listening. */
  about: Text,
  /** Paragraphs or lines. Without a speaker a narrator reads, in either voice. */
  lines: z.array(z.strictObject({ speaker: Id.optional(), text: Text, translation: Text })).min(2),
  /** Names for this text only, where a voice plays somebody else: speaker → name. */
  cast: z.record(Id, Text).optional(),
  /** Words the course has not taught yet, as they stand in the text → meaning. */
  words: z.record(z.string(), Text),
  /** Language of the questions. */
  lang: z.enum(['en', 'sr']),
  questions: z.array(PassageQuestion).min(4).max(6),
  /** Sentences of the text to write by ear at the end. */
  dictation: z.array(Text).min(1).max(2),
});

export const Exercise = z.discriminatedUnion('type', [
  ConversationEx,
  DialogueEx,
  TilesEx,
  TypeEx,
  ListenEx,
  MatchEx,
  FillEx,
  AspectEx,
  ChoiceEx,
  RoleplayEx,
  PassageEx,
]);

// ---------- Grammar cards ----------

const Block = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('text'), text: Text }),
  z.strictObject({
    type: z.literal('table'),
    head: z.array(z.string()),
    rows: z.array(z.array(z.string())).min(1),
  }),
  z.strictObject({
    type: z.literal('examples'),
    items: z.array(z.strictObject({ sr: Text, en: Text })).min(1),
  }),
  z.strictObject({ type: z.literal('tip'), text: Text }),
]);

export const GrammarCard = z.strictObject({
  id: Id,
  title: Text,
  /** One line under the title in the Grammar list. */
  summary: Text,
  reviewed: z.boolean(),
  blocks: z.array(Block).min(1),
});

// ---------- Units and lessons ----------

export const Lesson = z.strictObject({
  id: Id,
  title: Text,
  kind: z.enum(['conversation', 'parts', 'your-turn']),
  reviewed: z.boolean(),
  exercises: z.array(Exercise).min(1),
});

/** Hint for a Serbian word or chunk; keys are lowercase (see engine/gloss.ts). */
export const GlossEntry = z.strictObject({
  en: Text,
  /** Vocabulary entry it belongs to, when there is one. */
  vocab: Id.optional(),
});

export const Unit = z.strictObject({
  id: UnitId,
  level: Level,
  /** Section number within the level (see docs/curriculum). */
  section: z.number().int().positive(),
  /** Serbian title, e.g. "Zdravo!". */
  title: Text,
  titleEn: Text,
  /** Conversation situation the unit builds towards. */
  situation: Text,
  reviewed: z.boolean(),
  glossary: z.record(z.string(), GlossEntry),
  /** English word or phrase → Serbian, for hints on English prompts. */
  glossaryEn: z.record(z.string(), Text),
  grammar: z.array(GrammarCard),
  lessons: z.array(Lesson).min(1),
  /** On the last unit of a section: a longer story and questions, then a section test. */
  checkpoint: z
    .strictObject({
      title: Text,
      exercises: z.array(Exercise).min(2),
    })
    .optional(),
});

export type VocabEntry = z.infer<typeof VocabEntry>;
export type Character = z.infer<typeof Character>;
export type Exercise = z.infer<typeof Exercise>;
export type PassageEx = z.infer<typeof PassageEx>;
export type ExerciseType = Exercise['type'];
export type GrammarCard = z.infer<typeof GrammarCard>;
export type GrammarBlock = z.infer<typeof Block>;
export type Lesson = z.infer<typeof Lesson>;
export type Unit = z.infer<typeof Unit>;
export type RoleplayNode = z.infer<typeof RoleplayNode>;
export { GAP };
