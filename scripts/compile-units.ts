// Compiles content/source/*.txt (the authoring format, see docs/content-format.md)
// into content/units/*.json and content/vocab.json. Run: npm run content
// (validate and build run it first, so the JSON always matches the sources).
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promptsToSerbian } from '../src/content/texts.ts';
import type { Unit, VocabEntry } from '../src/content/schema.ts';
import { AnswersError, compileAnswers } from './answers-source.ts';
import { compileForms, FormsError } from './forms-source.ts';
import { parseRules, readings, RulesError } from './grammar-tags.ts';
import { compilePassages, PassageError } from './passage-source.ts';
import { compilePractice, PracticeError } from './practice-source.ts';
import { isNameForm } from '../src/content/validate.ts';
import { glossKey } from '../src/engine/gloss.ts';
import { planReturns } from './returns-source.ts';
import { tagAndPlan } from './spiral-source.ts';
import { compileUnit, SourceError } from './unit-source.ts';
import { serbianTexts } from '../src/content/texts.ts';
import { normalize } from '../src/engine/answer.ts';

const ROOT = join(import.meta.dirname, '..');
const SOURCE = join(ROOT, 'content', 'source');
const PRACTICE = join(ROOT, 'content', 'practice');
const PASSAGES = join(ROOT, 'content', 'passages');
const UNITS = join(ROOT, 'content', 'units');

/** Leaves an unchanged file alone, so a running dev server doesn't reload for nothing. */
function save(path: string, text: string): void {
  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text);
}

/** One entry per line: compact, and a change shows as a change to that line. */
const lines = (o: Record<string, unknown>) => `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`;

export function compileAll(): { units: number; words: number } {
  const characters = JSON.parse(readFileSync(join(ROOT, 'content', 'characters.json'), 'utf8')) as { id: string; name: string; role?: boolean }[];
  const speakers = new Set(characters.map((c) => c.id));
  const names = Object.fromEntries(characters.map((c) => [c.id, c.name]));
  const files = readdirSync(SOURCE).filter((f) => f.endsWith('.txt')).sort();
  const earlierWords: string[] = [];
  const vocab: VocabEntry[] = [];
  const vocabIds = new Set<string>();
  const written = new Set<string>();
  const units: Unit[] = [];

  for (const f of files) {
    const text = readFileSync(join(SOURCE, f), 'utf8').replace(/^\uFEFF/, '');
    let compiled;
    try {
      compiled = compileUnit(text, { earlierWords: [...earlierWords], speakers, names });
    } catch (e) {
      if (e instanceof SourceError) throw new SourceError(`content/source/${f}: ${e.message}`);
      throw e;
    }
    const { unit } = compiled;
    if (`${unit.id}.txt` !== f) throw new SourceError(`content/source/${f}: the header says ${unit.id}`);
    save(join(UNITS, `${unit.id}.json`), JSON.stringify(unit, null, 1) + '\n');
    written.add(`${unit.id}.json`);
    units.push(unit);
    for (const v of compiled.vocab) {
      if (vocabIds.has(v.id)) continue; // taught earlier: keep the first unit
      vocabIds.add(v.id);
      vocab.push(v);
    }
    // Extra words stay out, so that adding some doesn't change the exercises of later units.
    earlierWords.push(...Object.keys(unit.glossary).filter((k) => !k.includes(' ') && !compiled.extraKeys.has(k)));
  }

  // Units are generated from sources only: drop JSON whose source is gone.
  for (const f of readdirSync(UNITS)) if (f.endsWith('.json') && !written.has(f)) unlinkSync(join(UNITS, f));
  save(join(ROOT, 'content', 'vocab.json'), JSON.stringify(vocab, null, 1) + '\n');
  // Only the parts of speech reach the app: enough to choose plausible wrong answers.
  save(join(ROOT, 'content', 'lexicon.json'), JSON.stringify(Object.fromEntries(vocab.map((v) => [v.id, v.pos])), null, 0) + '\n');
  try {
    const answers = compileAnswers(readFileSync(join(ROOT, 'content', 'answers.txt'), 'utf8'), promptsToSerbian(units));
    save(join(ROOT, 'content', 'answers.json'), JSON.stringify(answers, null, 1) + '\n');
  } catch (e) {
    throw e instanceof AnswersError ? new SourceError(`content/answers.txt: ${e.message}`) : e;
  }
  // How every word changes, which grammar card each sentence uses, and when the cards come back.
  try {
    const used = new Set(units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.flatMap(serbianTexts))).flatMap((t) => normalize(t).split(' ')));
    const forms = compileForms(readFileSync(join(ROOT, 'content', 'forms.txt'), 'utf8'), vocab, used);
    save(join(ROOT, 'content', 'forms.json'), lines(forms));
    const all = readings(forms);
    const numbers = new Set(vocab.filter((v) => v.pos === 'numeral').map((v) => v.lemma.toLowerCase()));
    const rules = parseRules(readFileSync(join(ROOT, 'content', 'grammar-rules.txt'), 'utf8'), all, numbers);
    const { tags, spiral } = tagAndPlan(units, rules, all);
    save(join(ROOT, 'content', 'tags.json'), lines(Object.fromEntries(Object.entries(tags).map(([ex, cards]) => [ex, cards.join(' ')]))));
    save(join(ROOT, 'content', 'spiral.json'), lines(spiral));
    // New sentences for older words, one file per unit.
    const names = characters.filter((c) => !c.role).flatMap((c) => glossKey(c.name).split(' ').slice(-1));
    const textsIn = (dir: string) => new Map(readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
    const input = { units, vocab: new Map(vocab.map((v) => [v.id, { pos: v.pos, lemma: v.lemma }])), isName: (w: string) => isNameForm(w, names), speakers, rules, readings: all };
    const practice = compilePractice(textsIn(PRACTICE), input);
    save(join(ROOT, 'content', 'practice.json'), `{"units":${lines(practice.units)},"forms":${JSON.stringify(practice.forms)}}\n`);
    // Words no later unit uses again: when they come back.
    save(join(ROOT, 'content', 'returns.json'), lines(planReturns(units, practice, input.vocab, all).returns));
    // Longer texts to listen to and read.
    const passages = compilePassages(textsIn(PASSAGES), input);
    save(join(ROOT, 'content', 'passages.json'), `{"texts":${lines(passages.texts)},"forms":${JSON.stringify(passages.forms)}}\n`);
  } catch (e) {
    throw e instanceof FormsError || e instanceof RulesError || e instanceof PracticeError || e instanceof PassageError ? new SourceError(e.message) : e;
  }
  return { units: files.length, words: vocab.length };
}

if (import.meta.main) {
  try {
    const r = compileAll();
    console.log(`Compiled ${r.units} unit(s), ${r.words} vocabulary entries.`);
  } catch (e) {
    console.error(`Content compile failed:\n  - ${(e as Error).message}`);
    process.exit(1);
  }
}
