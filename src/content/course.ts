// The whole course as the app sees it: units in order, characters, and a combined
// glossary. Built from the JSON files in content/ (validated at build time too).
import { glossKey } from '../engine/gloss.ts';
import type { Spec } from '../engine/forms.ts';
import { NO_ANSWERS, type Answers } from './answers.ts';
import type { Character, GrammarCard, PassageEx, Unit as UnitT } from './schema.ts';
import { promptKey, promptsToSerbian } from './texts.ts';
import { NO_PASSAGES, type PassageFile } from './passages.ts';
import { NO_PRACTICE, type PracticeFile, type PracticeItem } from './practice.ts';
import { parseLookBack, parseReturn, type ReturnsFile, type LookBack, type SpiralFile } from './spiral.ts';

/** Dictionary word → its part of speech; generated from the sources (content/lexicon.json). */
export type Lexicon = Record<string, string>;

export interface GlossHint {
  en: string;
  /** Unit where the word or chunk is taught. */
  unit: string;
  /** Dictionary word it is a form of, when the content says so. */
  vocab?: string;
  pos?: string;
}

export interface Course {
  units: UnitT[];
  characters: Record<string, Character>;
  /** Serbian word or chunk → hint, over all units. */
  glossary: Map<string, GlossHint>;
  /** English → Serbian hints for English prompts, over all units. */
  glossaryEn: Record<string, string>;
  grammar: Map<string, { card: GrammarCard; unit: UnitT }>;
  /** What else counts as right (content/answers.txt). */
  answers: Answers;
  /** English sentence (its promptKey) → every Serbian answer known for it, from all lessons and from `answers`. */
  translations: Map<string, string[]>;
  /** Grammar from earlier units that comes back in a lesson, by lesson id (content/spiral.json). */
  spiral: Map<string, LookBack[]>;
  /** How each word changes its form (content/forms.json): to explain mistakes. */
  forms: Record<string, Spec>;
  /** New sentences for older words, by the lesson that brings them (content/practice.json). */
  practice: Map<string, PracticeItem[]>;
  /** Longer texts to listen to and read, by unit (content/passages.json). */
  passages: Map<string, PassageEx>;
  /** Words that would never be used again, by the unit that brings them back (content/returns.json). */
  returns: Map<string, LookBack[]>;
  /** Forms only the new sentences and the longer texts use → the word they belong to. */
  formOf: Record<string, string>;
}

export function buildCourse(units: UnitT[], characters: Character[], lexicon: Lexicon = {}, answers: Answers = NO_ANSWERS, spiral: SpiralFile = {}, forms: Record<string, Spec> = {}, practice: PracticeFile = NO_PRACTICE, passages: PassageFile = NO_PASSAGES, returns: ReturnsFile = {}): Course {
  const sorted = [...units].sort((a, b) => a.id.localeCompare(b.id));
  const glossary = new Map<string, GlossHint>();
  const glossaryEn: Record<string, string> = {};
  const grammar = new Map<string, { card: GrammarCard; unit: UnitT }>();
  for (const unit of sorted) {
    for (const [k, g] of Object.entries(unit.glossary)) if (!glossary.has(glossKey(k))) glossary.set(glossKey(k), { en: g.en, unit: unit.id, vocab: g.vocab, pos: g.vocab ? lexicon[g.vocab] : undefined });
    for (const [k, v] of Object.entries(unit.glossaryEn)) glossaryEn[glossKey(k)] ??= v;
    for (const card of unit.grammar) grammar.set(card.id, { card, unit });
  }
  const translations = promptsToSerbian(sorted);
  for (const [prompt, more] of Object.entries(answers.sentences)) translations.set(promptKey(prompt), [...(translations.get(promptKey(prompt)) ?? []), ...more]);
  const byHost = new Map<string, PracticeItem[]>();
  for (const p of Object.values(practice.units).flat()) {
    byHost.set(p.host, [...(byHost.get(p.host) ?? []), p]);
    translations.set(promptKey(p.en), [...new Set([...(translations.get(promptKey(p.en)) ?? []), ...p.sr])]);
  }
  const back = new Map(Object.entries(spiral).map(([lesson, lines]) => [lesson, lines.map((l) => parseLookBack(lesson, l))]));
  return { answers, translations, spiral: back, forms, practice: byHost, formOf: { ...passages.forms, ...practice.forms }, passages: new Map(Object.entries(passages.texts)), returns: new Map(Object.entries(returns).map(([unit, lines]) => [unit, lines.map((l) => parseReturn(unit, l))])), units: sorted, characters: Object.fromEntries(characters.map((c) => [c.id, c])), glossary, glossaryEn, grammar };
}

/** Whether a word is taught up to (and including) a unit: for when only that matters, without building a glossary. */
export const taughtUpTo = (course: Course, unitId: string) => ({
  has: (key: string): boolean => {
    const g = course.glossary.get(key);
    return !!g && g.unit <= unitId;
  },
});

const upToCache = new WeakMap<Course, Map<string, Map<string, GlossHint>>>();

/** Glossary limited to what is taught up to (and including) a unit. Built once per unit. */
export function glossaryUpTo(course: Course, unitId: string): Map<string, GlossHint> {
  let units = upToCache.get(course);
  if (!units) upToCache.set(course, (units = new Map()));
  let map = units.get(unitId);
  if (!map) units.set(unitId, (map = new Map([...course.glossary].filter(([, g]) => g.unit <= unitId))));
  return map;
}
