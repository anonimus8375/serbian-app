// The optional Ćirilica module (content/cyrillic.json): reading only, unlocked at B2,
// outside the main path. Its texts are stored in Latin script and turned into Cyrillic
// by the app, so a letter can never be mistyped. It teaches no new words.
import { z } from 'zod';
import { glossKey, segment } from '../engine/gloss.ts';
import { AZBUKA, lettersOf } from '../engine/cyrillic.ts';
import { Id } from './schema.ts';

const Text = z.string().min(1);

export const CyrillicItem = z.discriminatedUnion('type', [
  /** See the Cyrillic text, pick how it reads. The first option is `text` itself. */
  z.strictObject({ type: z.literal('read'), text: Text, wrong: z.array(Text).min(1).max(3), note: z.string().optional() }),
  /** See the Cyrillic text, type it in Latin letters. */
  z.strictObject({ type: z.literal('type'), text: Text, note: z.string().optional() }),
  /** See the Cyrillic text, answer a question about it. The first answer is right. */
  z.strictObject({ type: z.literal('sign'), text: Text, question: Text, answers: z.array(Text).min(2).max(4), note: z.string().optional() }),
  /** Letters, matched with their Latin form. */
  z.strictObject({ type: z.literal('letters'), letters: z.array(z.enum(AZBUKA)).min(3).max(6) }),
  /** Words in Cyrillic, matched with their meaning. */
  z.strictObject({ type: z.literal('words'), pairs: z.array(z.tuple([Text, Text])).min(3).max(6) }),
]);

export const CyrillicLesson = z.strictObject({
  id: Id,
  title: Text,
  summary: Text,
  /** Shown before the first exercise. */
  intro: z.array(Text).min(1),
  /** Letters taught here, each with an example word. */
  letters: z.array(z.strictObject({ letter: z.enum(AZBUKA), example: Text })),
  tip: z.string().optional(),
  /** Show every text in handwritten shapes. */
  handwritten: z.boolean().optional(),
  items: z.array(CyrillicItem).min(8),
});

export const CyrillicModule = z.strictObject({
  reviewed: z.boolean(),
  /** Names of places and people that need no hint. */
  names: z.array(Text),
  lessons: z.array(CyrillicLesson).min(1),
});

export type CyrillicItem = z.infer<typeof CyrillicItem>;
export type CyrillicLesson = z.infer<typeof CyrillicLesson>;
export type CyrillicModule = z.infer<typeof CyrillicModule>;

/** Every Latin text of the module that is shown in Cyrillic. */
export function cyrillicTexts(lesson: CyrillicLesson): string[] {
  return [
    ...lesson.letters.map((l) => l.example),
    ...lesson.items.flatMap((i) => (i.type === 'letters' ? [] : i.type === 'words' ? i.pairs.map(([w]) => w) : [i.text])),
  ];
}

/** Problems a reader would trip over: unknown words, letters not taught yet, no right answer. */
export function validateCyrillic(data: unknown, glossary: Set<string>): string[] {
  const parsed = CyrillicModule.safeParse(data);
  if (!parsed.success) return parsed.error.issues.map((i) => `cyrillic.json ${i.path.join('.')}: ${i.message}`);
  const errors: string[] = [];
  const { lessons, names } = parsed.data;
  const known = new Set([...glossary, ...names.map(glossKey)]);
  const taught = new Set<string>();
  const ids = new Set<string>();
  for (const lesson of lessons) {
    const at = `cyrillic.json ${lesson.id}`;
    if (ids.has(lesson.id)) errors.push(`${at}: used twice`);
    ids.add(lesson.id);
    for (const { letter, example } of lesson.letters) {
      if (taught.has(letter)) errors.push(`${at}: "${letter}" was already taught`);
      taught.add(letter);
      if (!lettersOf(example).includes(letter)) errors.push(`${at}: "${example}" has no "${letter}"`);
    }
    for (const text of cyrillicTexts(lesson)) {
      const early = lettersOf(text).filter((l) => !taught.has(l));
      if (early.length) errors.push(`${at}: "${text}" uses letters not taught yet: ${[...new Set(early)].join(' ')}`);
      for (const piece of segment(text, (k) => known.has(k))) {
        if (!piece.key && /\p{L}/u.test(piece.text)) errors.push(`${at}: "${piece.text.trim()}" is not taught in the course ("${text}")`);
      }
    }
    for (const item of lesson.items) {
      if (item.type === 'letters') {
        for (const l of item.letters) if (!taught.has(l)) errors.push(`${at}: matching uses "${l}", not taught yet`);
      }
      const options = item.type === 'read' ? [item.text, ...item.wrong] : item.type === 'sign' ? item.answers : [];
      if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) errors.push(`${at}: repeated option in "${options[0]}"`);
      if (item.type === 'words' && new Set(item.pairs.map(([, en]) => en)).size !== item.pairs.length) errors.push(`${at}: two pairs with the same meaning`);
    }
  }
  for (const l of AZBUKA) if (!taught.has(l)) errors.push(`cyrillic.json: the letter "${l}" is never taught`);
  return errors;
}
