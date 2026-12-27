// Words that no later unit uses again, not even in a sentence written to bring them back
// ("back:" in content/practice/*.txt): each gets a sentence of its own unit back a few units
// later, whole if it is short, otherwise with that word to write. The slot is one that a random
// older sentence had, so nothing gets longer. See content/returns.json and src/engine/spiral.ts.
import type { PracticeFile } from '../src/content/practice.ts';
import type { Exercise, Unit } from '../src/content/schema.ts';
import { wordsAt, type ReturnsFile } from '../src/content/spiral.ts';
import { sentenceWithMeaning, taughtTexts } from '../src/content/texts.ts';
import { glossKey, keysIn } from '../src/engine/gloss.ts';
import type { Readings } from './grammar-tags.ts';
import { knownWords } from './known-words.ts';

/** How many units later, at the soonest. */
export const RETURN_AFTER = 3;
/** The last units take words sooner: there is little left after them. */
const SOONER = 2;
/** Longer sentences come back with one word missing. */
const WHOLE = 6;
const LONGEST = 11;
/** What a unit review takes beside the one sentence of every word lesson; where many words wait, a lesson has two. */
export const IN_REVIEW = 3;
/** Too many are waiting when it would take more units than this to clear them. */
const PATIENCE = 4;
const CONTENT = new Set(['noun', 'verb', 'adjective', 'adverb', 'interjection']);

export interface Returned {
  returns: ReturnsFile;
  /** Words without a later unit: in the last one, or in no sentence of their own. */
  left: string[];
  words: number;
}

export function planReturns(units: readonly Unit[], practice: PracticeFile, vocab: ReadonlyMap<string, { pos: string; lemma: string }>, readings: Readings): Returned {
  const { taught, relative } = knownWords(units, vocab, readings);
  const familyOf = (k: string) => taught.get(k)?.vocab ?? k;
  const home = new Map<string, number>();
  for (const [k, t] of taught) if (!k.includes(' ') && CONTENT.has(vocab.get(t.vocab ?? '')?.pos ?? '')) home.set(familyOf(k), Math.min(t.unit, home.get(familyOf(k)) ?? Infinity));
  const wordsOf = (s: string, unit: number) =>
    wordsAt(s).map((w, at) => {
      const key = glossKey(w.text);
      const known = (taught.get(key)?.unit ?? Infinity) <= unit ? key : relative(key, unit);
      return { at, text: w.text, family: known && familyOf(known) };
    });
  const again = new Set<string>();
  const use = (family: string | undefined, unit: number) => {
    if (family && unit > (home.get(family) ?? Infinity)) again.add(family);
  };
  units.forEach((u, unit) => {
    for (const l of u.lessons) for (const ex of l.exercises) for (const t of taughtTexts(ex)) for (const k of keysIn(t, (w) => taught.has(w)).flatMap((x) => x.split(' '))) use(familyOf(k), unit);
    for (const p of practice.units[u.id] ?? []) for (const w of wordsOf(p.sr[0], unit)) use(w.family, unit);
  });

  const lost = [...home].filter(([f]) => !again.has(f));
  const lessons = units.map((u) => u.lessons.filter((l) => l.kind === 'parts').length);
  const waiting: { unit: number; ref: string; words: string[] }[] = [];
  const out: string[][] = units.map(() => []);
  const left: string[] = [];
  units.forEach((u, unit) => {
    const open = new Set(lost.filter(([, h]) => h === unit).map(([f]) => f));
    if (!open.size) return;
    const sources = u.lessons.flatMap((l) =>
      l.exercises.flatMap((ex: Exercise) => {
        const pair = sentenceWithMeaning(ex);
        if (!pair || /[()=/…]/.test(pair.join(''))) return [];
        const words = wordsOf(pair[0], unit);
        if (words.length < 2 || words.length > LONGEST) return [];
        const whole = (ex.type === 'type' || ex.type === 'tiles') && ex.direction === 'to-sr' && words.length <= WHOLE;
        return [{ ref: `${l.id}/${ex.id}`, sentence: pair[0], whole, words }];
      }),
    );
    const chosen: { ref: string; words: string[] }[] = [];
    const said = new Set<string>();
    const gain = (s: (typeof sources)[number]) => new Set(s.words.map((w) => w.family).filter((f) => f && open.has(f))).size;
    for (;;) {
      const best = sources.filter((s) => s.whole && !said.has(s.sentence)).map((s) => ({ s, n: gain(s) })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.s.words.length - b.s.words.length)[0];
      if (!best) break;
      said.add(best.s.sentence);
      chosen.push({ ref: best.s.ref, words: best.s.words.flatMap((w) => (w.family && open.has(w.family) ? [w.family] : [])) });
      for (const w of best.s.words) if (w.family) open.delete(w.family);
    }
    for (const f of [...open]) {
      const options = sources.flatMap((s) => {
        const at = s.words.filter((w) => w.family === f);
        return at.length === 1 && s.words.filter((w) => glossKey(w.text) === glossKey(at[0].text)).length === 1 ? [{ s, w: at[0] }] : [];
      });
      const best = options.sort((a, b) => a.s.words.length - b.s.words.length)[0];
      if (!best) {
        left.push(f);
        continue;
      }
      const base = vocab.get(f)?.lemma;
      chosen.push({ ref: [best.s.ref, best.w.at, ...(base && /^\p{L}+$/u.test(base) && glossKey(base) !== glossKey(best.w.text) ? [base] : [])].join(' '), words: [f] });
    }
    waiting.push(...chosen.map((c) => ({ ...c, unit })));
  });
  // Unit by unit, those that have waited longest first; never the same unit's words in one lump.
  const last = units.length - 1;
  for (let n = 1; n <= last; n++) {
    const after = n > last - 2 * PATIENCE ? (n === last ? 1 : SOONER) : RETURN_AFTER;
    const ready = waiting.filter((w) => w.unit + after <= n);
    const room = Math.min(2 * lessons[n], Math.max(lessons[n], Math.ceil(ready.length / Math.min(PATIENCE, last - n + 1)))) + IN_REVIEW - (practice.units[units[n].id] ?? []).filter((p) => p.back).length;
    for (const w of ready.slice(0, Math.max(0, room))) {
      out[n].push(w.ref);
      waiting.splice(waiting.indexOf(w), 1);
    }
  }
  left.push(...waiting.flatMap((w) => w.words));
  return { returns: Object.fromEntries(units.map((u, n) => [u.id, out[n]] as const).filter(([, l]) => l.length)), left, words: lost.length };
}
