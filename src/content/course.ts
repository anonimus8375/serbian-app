// The whole course as the app sees it: units in order, characters, and a combined
// glossary. Built from the JSON files in content/ (validated at build time too).
import charactersJson from '../../content/characters.json';
import { glossKey } from '../engine/gloss.ts';
import { Characters, Unit, type Character, type GrammarCard, type Unit as UnitT } from './schema.ts';

export interface GlossHint {
  en: string;
  /** Unit where the word or chunk is taught. */
  unit: string;
}

export interface Course {
  units: UnitT[];
  characters: Record<string, Character>;
  /** Serbian word or chunk → hint, over all units. */
  glossary: Map<string, GlossHint>;
  /** English → Serbian hints for English prompts, over all units. */
  glossaryEn: Record<string, string>;
  grammar: Map<string, { card: GrammarCard; unit: UnitT }>;
}

export function buildCourse(units: UnitT[], characters: Character[]): Course {
  const sorted = [...units].sort((a, b) => a.id.localeCompare(b.id));
  const glossary = new Map<string, GlossHint>();
  const glossaryEn: Record<string, string> = {};
  const grammar = new Map<string, { card: GrammarCard; unit: UnitT }>();
  for (const unit of sorted) {
    for (const [k, g] of Object.entries(unit.glossary)) if (!glossary.has(glossKey(k))) glossary.set(glossKey(k), { en: g.en, unit: unit.id });
    for (const [k, v] of Object.entries(unit.glossaryEn)) glossaryEn[glossKey(k)] ??= v;
    for (const card of unit.grammar) grammar.set(card.id, { card, unit });
  }
  return { units: sorted, characters: Object.fromEntries(characters.map((c) => [c.id, c])), glossary, glossaryEn, grammar };
}

/** Glossary limited to what is taught up to (and including) a unit. */
export function glossaryUpTo(course: Course, unitId: string): Map<string, GlossHint> {
  return new Map([...course.glossary].filter(([, g]) => g.unit <= unitId));
}

let cached: Course | undefined;

/** The course bundled with the app. */
export function loadCourse(): Course {
  if (cached) return cached;
  const files = import.meta.glob('../../content/units/*.json', { eager: true, import: 'default' });
  const units = Object.values(files).map((data) => Unit.parse(data));
  cached = buildCourse(units, Characters.parse(charactersJson));
  return cached;
}
