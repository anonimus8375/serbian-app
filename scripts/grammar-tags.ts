// Finds the grammar cards a Serbian sentence uses, by the rules in content/grammar-rules.txt.
// Used when the content is compiled, to tag every exercise and to choose the look-backs.
import type { Cell, Paradigm, Spec } from '../src/engine/forms.ts';
import { paradigm } from '../src/engine/forms.ts';
import { wordsAt } from '../src/content/spiral.ts';

export class RulesError extends Error {}

export interface Reading {
  lemma: string;
  cell: Cell;
}
/** Every form of every word → what it can be. */
export type Readings = Map<string, Reading[]>;

export function readings(specs: Record<string, Spec>): Readings {
  const all: Readings = new Map();
  for (const [key, spec] of Object.entries(specs)) {
    const lemma = key.replace(/#\d$/, '');
    const forms: Paradigm = paradigm(lemma, spec);
    for (const [form, cells] of forms) {
      let list = all.get(form);
      if (!list) all.set(form, (list = []));
      for (const cell of cells) list.push({ lemma, cell });
    }
  }
  return all;
}

type Test = (word: string, i: number, words: Token[]) => boolean;
interface Item {
  /** A word, a row of up to two free words, or the edge of a sentence. */
  kind: 'word' | 'free' | 'start' | 'end';
  test?: Test;
  target?: boolean;
  /** Features asked of a noun or adjective, to check that neighbours agree. */
  query?: Query;
  optional?: boolean;
  /** Every word that fits, when they can be listed. */
  words?: Set<string>;
}
interface Query {
  kind: string;
  want: Partial<Cell>;
}
export interface Token {
  text: string;
  word: string;
  /** Punctuation right before this word. */
  gap: string;
}
export interface Rule {
  card: string;
  source: string;
  items: Item[];
}

export function tokens(sentence: string): Token[] {
  let end = 0;
  return wordsAt(sentence).map(({ text, at }) => {
    const gap = sentence.slice(end, at);
    end = at + text.length;
    return { text, word: text.toLowerCase(), gap };
  });
}

/** "Učio sam srpski": the language, not an adjective about me. */
const LANGUAGE = /(sk|čk|šk)i$/;
/** "U subotu": when, not where to. */
const TIMES = new Set('ponedeljak utorak sredu četvrtak petak subotu nedelju podne ponoć sekundu minut sat'.split(' '));
/** Short forms of biti and hteti, and da: never the verb a rule asks for. */
const HELPERS = new Set('sam si je smo ste su ću ćeš će ćemo ćete da'.split(' '));
const PLACE = new Set(['u', 'na', 'o', 'po', 'pred', 'nad', 'pod', 'među', 'za', 'kroz', 'uz', 'sa', 's', 'iz', 'od', 'do', 'kod', 'bez', 'zbog', 'posle', 'pre', 'oko', 'ispred', 'iza', 'pored', 'blizu', 'preko', 'između', 'iznad', 'ispod', 'protiv', 'prema', 'niz']);

function query(text: string): Query {
  const [kind = '', ...rest] = text.split(' ').filter(Boolean);
  const want: Partial<Cell> = {};
  for (const f of rest) {
    if (/^(nom|gen|dat|acc|voc|ins)$/.test(f)) want.case = f as Cell['case'];
    else if (f === 'sg' || f === 'pl') want.num = f;
    else if (/^[mfn]$/.test(f)) want.gender = f as Cell['gender'];
    else if (/^[123]$/.test(f)) want.person = Number(f) as 1;
    else if (/^(inf|pres|past|imp|pass|aor|adv)$/.test(f)) want.tense = f as Cell['tense'];
    else if (f === 'comp' || f === 'sup') want.degree = f;
    else if (f === 'living') want.living = true;
    else throw new RulesError(`"{${text}}": what is "${f}"?`);
  }
  if (kind && !/^(noun|adj|det|verb|pron|num)$/.test(kind)) throw new RulesError(`"{${text}}": what is "${kind}"?`);
  return { kind, want };
}

const fits = (c: Cell, q: Query) =>
  !c.unsure &&
  (!q.kind || c.kind === q.kind || (q.kind === 'det' && (c.kind === 'adj' || (c.kind === 'pron' && !!c.gender && !c.person)))) &&
  (q.want.degree || !c.degree) &&
  (Object.keys(q.want) as (keyof Cell)[]).every((k) => c[k] === q.want[k]);

/** The look-alike of a case that would make the reading a guess: vidim kuće (these houses) or of the house. */
const CONFUSED: Partial<Record<NonNullable<Cell['case']>, Cell['case'][]>> = { acc: ['nom'], gen: ['nom', 'acc'], ins: ['nom', 'gen'], dat: ['nom', 'gen', 'acc'], voc: ['nom'] };

export function parseRules(text: string, all: Readings, numbers: ReadonlySet<string>): Rule[] {
  const out: Rule[] = [];
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const at = line.indexOf(' = ');
    if (at < 0) throw new RulesError(`content/grammar-rules.txt line ${n + 1}: "${line}"`);
    const card = line.slice(0, at);
    try {
      for (const source of line.slice(at + 3).split(' | ')) out.push({ card, source: source.trim(), items: items(source.trim(), all, numbers) });
    } catch (e) {
      throw e instanceof RulesError ? new RulesError(`content/grammar-rules.txt line ${n + 1} (${card}): ${e.message}`) : e;
    }
  });
  return out;
}

function items(source: string, all: Readings, numbers: ReadonlySet<string>): Item[] {
  const parts = source.match(/\{[^}]*\}[!?]?|\S+/g) ?? [];
  const list = parts.map((p, i): Item => {
    if (p === '^') return { kind: 'start' };
    if (p === '$') return { kind: 'end' };
    if (p === '..') return { kind: 'free' };
    const target = p.endsWith('!');
    const optional = p.endsWith('?');
    const core = target || optional ? p.slice(0, -1) : p;
    if (core.startsWith('{')) {
      const q = query(core.slice(1, -1));
      if (!q.kind) return { kind: 'word', target, optional, test: () => true };
      if (q.kind === 'num') return { kind: 'word', target, optional, test: (w) => numbers.has(w) || /^\d+$/.test(w) };
      // Right after a preposition or another fixed word the case is clear; elsewhere it must not look like another one.
      const before = parts[i - 1];
      const fixed = !!before && !/^[{@^.*]/.test(before);
      const places = fixed && before.replace(/[!?]$/, '').split('/').every((w) => w === 'u' || w === 'na');
      const test: Test = (w, at, ws) => {
        const r = all.get(w);
        if (!r?.some((x) => fits(x.cell, q))) return false;
        const other = r.some((x) => !fits(x.cell, q) && x.cell.kind !== (q.kind === 'det' ? 'adj' : q.kind));
        if (q.want.tense === 'aor' && r.some((x) => x.cell.tense !== 'aor')) return false;
        if (q.want.tense === 'imp' && (other || r.some((x) => x.cell.tense === 'pres'))) return false;
        if (q.want.tense === 'pass' && (other || r.some((x) => x.cell.tense !== 'pass'))) return false;
        if (q.kind === 'adj' && LANGUAGE.test(w)) return false;
        if (q.want.tense === 'past' && r.some((x) => x.cell.kind !== 'verb')) return false;
        if (q.want.tense === 'pres' && (other || HELPERS.has(w))) return false;
        if (q.want.degree && (other || r.some((x) => x.cell.kind === 'verb') || w === 'više' || w === 'manje')) return false;
        const c = q.want.case;
        if (c === 'ins' && w === 'noću') return false;
        if (!c || q.kind === 'verb') return true;
        // u + where or where to: the form has to say which.
        if (places && c === 'dat') return !r.some((x) => x.cell.case === 'acc' || (x.cell.case === 'nom' && x.cell.kind === 'noun'));
        if (places && c === 'acc' && TIMES.has(w)) return false;
        if (places && c === 'acc') return !r.some((x) => x.cell.case === 'dat');
        if (fixed) return !r.some((x) => x.cell.kind !== q.kind && x.cell.kind !== 'noun' && x.cell.kind !== 'adj');
        // Not after a preposition the rule doesn't know about: posle piva is not many beers.
        const back = all.get(ws[at - 1]?.word ?? '')?.some((x) => x.cell.kind === 'adj' || x.cell.kind === 'num' || (x.cell.kind === 'pron' && !!x.cell.gender)) ? at - 2 : at - 1;
        if (PLACE.has(ws[back]?.word) || PLACE.has(ws[at - 1]?.word)) return false;
        return !r.some((x) => (CONFUSED[c]?.includes(x.cell.case) ?? false) || x.cell.kind === 'verb');
      };
      return { kind: 'word', target, optional, test, query: q };
    }
    // Listed words, forms included, go into one set; the rest are tried one by one.
    const words = new Set<string>();
    const tests: Test[] = [];
    for (const alt of core.split('/')) {
      if (alt.startsWith('@')) {
        const [lemma, tense] = alt.slice(1).split(':');
        const forms = formsOf(all, lemma, tense);
        if (!forms.size) throw new RulesError(`"${alt}" is not in the form table`);
        for (const f of forms) words.add(f);
      } else if (alt.startsWith('*')) tests.push((w) => w.length > alt.length && w.endsWith(alt.slice(1)));
      else if (alt.endsWith('*')) tests.push((w) => w.length > alt.length && w.startsWith(alt.slice(0, -1)));
      else if (/^\p{Lu}/u.test(alt)) tests.push((_, i, ws) => ws[i].text === alt);
      else words.add(alt);
    }
    return { kind: 'word', target, optional, words: tests.length ? undefined : words, test: (w, i, ws) => words.has(w) || tests.some((t) => t(w, i, ws)) };
  });
  return list;
}

const byLemma = new WeakMap<Readings, Map<string, [string, Reading][]>>();
/** The forms of one word that can't be another word: "piće" is a drink, not only "will drink". */
function formsOf(all: Readings, lemma: string, tense?: string): Set<string> {
  let index = byLemma.get(all);
  if (!index) {
    byLemma.set(all, (index = new Map()));
    for (const [form, list] of all) for (const x of list) (index.get(x.lemma) ?? index.set(x.lemma, []).get(x.lemma)!).push([form, x]);
  }
  const own = (index.get(lemma) ?? []).filter(([, x]) => !tense || x.cell.tense === tense);
  return new Set(own.filter(([f, x]) => f === lemma || !all.get(f)!.some((y) => y.lemma !== lemma && y.cell.kind !== x.cell.kind)).map(([f]) => f));
}

export interface Match {
  card: string;
  /** Index of the word to leave out, when the rule names one. */
  target?: number;
}

const byWord = new WeakMap<readonly Rule[], { always: Rule[]; needs: Map<string, Rule[]>; order: Map<Rule, number> }>();
/** The rules worth trying: most name a word without which they can't fit. */
function candidates(rules: readonly Rule[], ws: readonly Token[]): Rule[] {
  let index = byWord.get(rules);
  if (!index) {
    byWord.set(rules, (index = { always: [], needs: new Map(), order: new Map(rules.map((r, i) => [r, i])) }));
    for (const rule of rules) {
      const [least] = rule.items.flatMap((it) => (it.words && !it.optional ? [it.words] : [])).sort((a, b) => a.size - b.size);
      if (!least) index.always.push(rule);
      else for (const w of least) (index.needs.get(w) ?? index.needs.set(w, []).get(w)!).push(rule);
    }
  }
  const { needs, order } = index;
  return [...new Set([...index.always, ...ws.flatMap((w) => needs.get(w.word) ?? [])])].sort((a, b) => order.get(a)! - order.get(b)!);
}

/** The cards whose rule a sentence fits, each with every word that shows the pattern. */
export function matches(rules: readonly Rule[], sentence: string, all: Readings): Match[] {
  const ws = tokens(sentence);
  const starts = new Set(ws.flatMap((t, i) => (i === 0 || /[.!?…]/.test(t.gap) ? [i] : [])));
  const out = new Map<string, Match>();
  for (const rule of candidates(rules, ws)) {
    for (let i = 0; i < ws.length; i++) {
      const target = run(rule.items, 0, i, undefined, undefined);
      if (target !== null) out.set(`${rule.card}/${target.at}`, { card: rule.card, target: target.at });
    }
  }
  return [...out.values()];

  function run(list: Item[], k: number, i: number, at: number | undefined, prev: { q: Query; i: number } | undefined): { at?: number } | null {
    if (k === list.length) return { at };
    const it = list[k];
    if (it.kind === 'start') return starts.has(i) ? run(list, k + 1, i, at, prev) : null;
    if (it.kind === 'end') return i === ws.length || starts.has(i) ? run(list, k + 1, i, at, prev) : null;
    if (it.kind === 'free') {
      if (k === list.length - 1) return { at };
      for (let n = 0; n <= 2; n++) {
        const r = run(list, k + 1, i + n, at, undefined);
        if (r) return r;
        if (i + n >= ws.length || starts.has(i + n + 1)) break;
      }
      return null;
    }
    if (i < ws.length && it.test!(ws[i].word, i, ws) && !(k > 0 && list[k - 1].kind === 'word' && /[.!?;:…–]/.test(ws[i].gap)) && agree(prev, it.query, i)) {
      const r = run(list, k + 1, i + 1, it.target ? i : at, it.query ? { q: it.query, i } : undefined);
      if (r) return r;
    }
    return it.optional ? run(list, k + 1, i, at, prev) : null;
  }

  /** dobra + serija: there must be one case, number and gender both can be. */
  function agree(prev: { q: Query; i: number } | undefined, q: Query | undefined, i: number): boolean {
    if (!prev || !q || (prev.q.kind !== 'adj' && prev.q.kind !== 'det') || q.kind !== 'noun') return true;
    const a = all.get(ws[prev.i].word)!.filter((x) => fits(x.cell, prev.q));
    const b = all.get(ws[i].word)!.filter((x) => fits(x.cell, q));
    return a.some((x) => b.some((y) => x.cell.case === y.cell.case && x.cell.num === y.cell.num && x.cell.gender === y.cell.gender));
  }
}
