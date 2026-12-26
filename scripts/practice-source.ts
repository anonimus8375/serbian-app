// Compiles content/practice/*.txt: new sentences that bring older words back in later units.
// The format is described in docs/content-format.md.
import type { PracticeFile, PracticeItem } from '../src/content/practice.ts';
import type { Unit } from '../src/content/schema.ts';
import { serbianTexts, taughtTexts } from '../src/content/texts.ts';
import { glossKey, keysIn, segment } from '../src/engine/gloss.ts';
import { normalize } from '../src/engine/answer.ts';
import { matches, type Readings, type Rule } from './grammar-tags.ts';

export class PracticeError extends Error {}

/** More is no exercise in Serbian on a phone's keyboard. */
export const MAX_WORDS = 9;
/** Older words named in the hint. */
const HINTS = 3;
const CONTENT = new Set(['noun', 'verb', 'adjective', 'adverb', 'phrase', 'interjection']);

export interface PracticeInput {
  units: readonly Unit[];
  /** Vocabulary id → part of speech and dictionary form. */
  vocab: ReadonlyMap<string, { pos: string; lemma: string }>;
  /** Names that need no hint, in any form. */
  isName: (word: string) => boolean;
  speakers: ReadonlySet<string>;
  rules: readonly Rule[];
  readings: Readings;
}

/** A word lesson can only bring what has been taught by then. */
export function compilePractice(files: ReadonlyMap<string, string>, input: PracticeInput): PracticeFile {
  const { units, vocab, isName, speakers, rules, readings } = input;
  const number = new Map(units.map((u, i) => [u.id as string, i]));
  const taught = new Map<string, { unit: number; vocab?: string }>();
  units.forEach((u, unit) => {
    for (const [k, g] of Object.entries(u.glossary)) if (!taught.has(glossKey(k))) taught.set(glossKey(k), { unit, vocab: g.vocab });
  });
  // Another form of a word already taught: "pije" after "pijem", though "piti" never stood alone.
  const formsOf = new Map<string, { key: string; unit: number; own?: string }[]>();
  for (const [key, t] of taught) {
    if (key.includes(' ')) continue;
    const lemmas = [...new Set((readings.get(key) ?? []).map((r) => r.lemma))];
    // "selo" (village) looks like "sat down" too, but only the village was taught.
    const own = !t.vocab ? undefined : vocab.get(t.vocab)?.lemma;
    for (const lemma of own && lemmas.includes(own) ? [own] : lemmas) (formsOf.get(lemma) ?? formsOf.set(lemma, []).get(lemma)!).push({ key, unit: t.unit, own });
  }
  const relative = (word: string, n: number): string | undefined => {
    const meant = MEANT.get(word);
    const lemmas = meant ? [meant] : [...new Set((readings.get(word) ?? []).map((r) => r.lemma))];
    const direct = lemmas.map(glossKey).find((l) => (taught.get(l)?.unit ?? Infinity) <= n);
    if (direct) return direct;
    return lemmas.flatMap((l) => (formsOf.get(l) ?? []).filter((f) => f.unit <= n && !(meant && f.own === f.key))).sort((a, b) => a.unit - b.unit)[0]?.key;
  };
  /** The dictionary words behind a word or phrase, for the hint: "čekam u redu" → "čekati", "red". */
  const bases = (key: string): string[] =>
    key.split(' ').flatMap((w) => {
      const v = vocab.get(taught.get(w)?.vocab ?? '');
      const lemmas = [...new Set((readings.get(w) ?? []).filter((x) => x.cell.kind !== 'pron').map((x) => x.lemma))];
      if (v?.lemma === w || (v && lemmas.includes(v.lemma))) return CONTENT.has(v.pos) ? [v.lemma] : [];
      const meant = MEANT.get(w) || (lemmas.length === 1 ? lemmas[0] : undefined);
      return meant && !AUXILIARY.has(meant) ? [meant] : [];
    });
  /** For the writer: where the word would be fine. */
  const since = (word: string) => {
    const first = taught.has(word) ? word : relative(word, units.length);
    return first ? `, only in ${units[taught.get(first)!.unit].id}` : ', nor later';
  };
  const cardUnit = new Map(units.flatMap((u, i) => u.grammar.map((g) => [g.id as string, i] as const)));
  // How many later units use a word or a grammar card already: the rarest is what a sentence is for.
  const later = new Map<string, Set<number>>();
  const use = (key: string, unit: number, home: number) => unit > home && (later.get(key) ?? later.set(key, new Set()).get(key)!).add(unit);
  const familyOf = (key: string) => taught.get(key)?.vocab ?? key;
  const homeOf = new Map<string, number>();
  for (const [k, t] of taught) homeOf.set(t.vocab ?? k, Math.min(t.unit, homeOf.get(t.vocab ?? k) ?? Infinity));
  const existing = new Set<string>();
  const known = new Map<string, string[]>();
  const cardsIn = (s: string) => known.get(s) ?? known.set(s, [...new Set(matches(rules, s, readings).map((m) => m.card))]).get(s)!;
  units.forEach((u, unit) => {
    for (const l of u.lessons)
      for (const ex of l.exercises)
        for (const t of taughtTexts(ex)) {
          existing.add(normalize(t));
          for (const k of keysIn(t, (w) => taught.has(w)).flatMap((x) => x.split(' '))) if (taught.has(k)) use(familyOf(k), unit, homeOf.get(familyOf(k))!);
          for (const c of cardsIn(t)) use(`card ${c}`, unit, cardUnit.get(c)!);
        }
  });

  const out: PracticeFile = { units: {}, forms: {} };
  const errors: string[] = [];
  for (const [file, text] of files) {
    const id = file.replace(/\.txt$/, '');
    const n = number.get(id);
    if (n === undefined) throw new PracticeError(`content/practice/${file}: there is no unit ${id}`);
    const unit = units[n];
    const has = (k: string) => (taught.get(k)?.unit ?? Infinity) <= n;
    const parts = unit.lessons.map((l, at) => ({ l, at })).filter(({ l }) => l.kind === 'parts');
    const load = new Map<string, number>();
    const items: PracticeItem[] = [];

    /** First lesson of the unit after which a word or card of this unit is known. */
    const firstUse = (family: string) => unit.lessons.findIndex((l) => l.exercises.some((e) => serbianTexts(e).some((t) => keysIn(t, has).flatMap((k) => [k, ...k.split(' ')]).some((k) => familyOf(k) === family))));

    text.split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith('//') || line.startsWith('# ')) return;
      const at = `content/practice/${file}:${i + 1}`;
      const fail = (m: string) => void errors.push(`${at}: ${m} (${line})`);
      const item = parse(line);
      if (typeof item === 'string') return fail(item);
      if (item.speaker && !speakers.has(item.speaker)) return fail(`unknown speaker "${item.speaker}"`);
      if (item.card && (cardUnit.get(item.card) ?? Infinity) > n) return fail(`no card "${item.card}" yet`);
      if (item.kind === 'reuse' && existing.has(normalize(item.sr[0]))) return fail('the course has this sentence already');
      existing.add(normalize(item.sr[0]));
      if (normalize(item.sr[0]).split(' ').length > MAX_WORDS) return fail(`more than ${MAX_WORDS} words`);

      // Every word has to be known, in this form or another.
      let host = 0;
      let carries = false; // an older word that is worth a sentence
      const older = new Map<string, string>(); // dictionary word for the hint → family
      const recent = new Map<string, string>(); // the same, for words of this unit
      const shown = new Set<string>();
      const need = (key: string, inLine: boolean) => {
        const t = taught.get(key)!;
        const family = familyOf(key);
        const now = homeOf.get(family) === n || t.unit === n;
        if (now) host = Math.max(host, firstUse(family));
        for (const w of bases(key)) if (inLine) shown.add(w);
          else (now ? recent : older).set(w, family);
        const pos = vocab.get(t.vocab ?? '')?.pos;
        if (!inLine && !now && (pos ? CONTENT.has(pos) : key.includes(' '))) carries = true;
      };
      for (const [part, s, inLine] of [...item.sr.map((x, k) => [k, x, false] as const), ...(item.line ? [[0, item.line, true] as const] : [])])
        for (const seg of segment(s.replace(/“[^”]*”/g, ' '), has)) {
          if (seg.key) {
            if (part === 0) need(seg.key, inLine);
            continue;
          }
          for (const [w] of seg.text.matchAll(/\p{L}+(?:['’]\p{L}+)*/gu)) {
            const key = glossKey(w);
            if (MEANT.get(key) === '') continue;
            const lemma = relative(key, n);
            if (lemma) {
              if (part === 0) need(lemma, inLine);
              out.forms[key] ??= lemma;
            } else if (!isName(w) && (part === 0 || !(ALSO.has(key) || taught.has(key) || readings.has(key)))) fail(`"${w}" is not taught by ${id}${since(key)}`);
          }
        }
      const uses = (family: string) => later.get(family)?.size ?? 0;
      // The hint: words the answer needs and the screen does not show yet.
      const hidden = (m: Map<string, string>) => [...m].filter(([w]) => !shown.has(w)).sort(([, a], [, b]) => uses(a) - uses(b)).map(([w]) => w);
      item.words = [...new Set([...hidden(older), ...(item.kind === 'reuse' ? [] : hidden(recent))])].slice(0, HINTS);
      if (item.kind === 'reuse' && !carries) fail('brings no older word back');
      if (item.card && cardUnit.get(item.card) === n) host = Math.max(host, unit.lessons.findIndex((l) => l.exercises.some((e) => e.grammar === item.card)));
      if (!item.card) {
        const card = cardsIn(item.sr[0]).filter((c) => cardUnit.get(c)! < n).sort((a, b) => uses(`card ${a}`) - uses(`card ${b}`))[0];
        if (card) item.card = card;
      }
      const hosts = parts.filter((p) => p.at >= host);
      const [best] = (hosts.length ? hosts : parts.slice(-1)).sort((a, b) => (load.get(a.l.id) ?? 0) - (load.get(b.l.id) ?? 0));
      load.set(best.l.id, (load.get(best.l.id) ?? 0) + 1);
      items.push({ ...item, id: `${id}-p${items.length + 1}`, host: best.l.id });
    });
    out.units[id] = items;
  }
  if (errors.length) throw new PracticeError(errors.join('\n  - '));
  out.forms = Object.fromEntries(Object.entries(out.forms).sort(([a], [b]) => a.localeCompare(b)));
  return out;
}

/** Forms that look like another word: the word meant here, or none where the sentences use both. */
const MEANT = new Map<string, string>([
  ...'čim marko marku luku pravi pravu spavaću šala gori svoj neki drugom sama samo mora vere'.split(' ').map((w) => [w, ''] as const),
  ...Object.entries({
    dozvoli: 'dozvoliti', kapa: 'kapa', kapu: 'kapa', objavi: 'objaviti', odmori: 'odmoriti', operi: 'oprati',
    provodi: 'provoditi', rastu: 'rasti', šalu: 'šala', sredi: 'srediti', vodi: 'voditi',
  }),
]);
const AUXILIARY = new Set(['biti', 'hteti']);
/** Good Serbian that the course never uses. */
const ALSO = new Set(['l', 'hajdemo']);

type Draft = Omit<PracticeItem, 'id' | 'host'>;

/** "Serbian. || Another way. = English." with a task before it for the other kinds. */
function parse(line: string): Draft | string {
  const answer = (text: string): Pick<Draft, 'sr' | 'en'> | null => {
    const at = text.lastIndexOf(' = ');
    if (at < 0) return null;
    const sr = text.slice(0, at).split(' || ').map((s) => s.trim());
    const en = text.slice(at + 3).trim();
    return sr.every(Boolean) && en ? { sr, en } : null;
  };
  const m = /^(tell|ask|change)(?: ([a-z0-9-]+))?: (.*)$/.exec(line);
  if (!m) {
    const a = answer(line);
    return a ? { kind: 'reuse', ...a, words: [] } : 'expected "Serbian. = English."';
  }
  const [, kind, name, rest] = m;
  const fields = rest.split(' -> ').map((s) => s.trim());
  if (kind === 'tell') {
    const a = fields.length === 2 ? answer(fields[1]) : null;
    return a ? { kind, ...a, words: [], task: fields[0] } : 'expected "tell: situation -> Serbian. = English."';
  }
  const from = fields.length === 3 ? answer(fields[0]) : null;
  const a = fields.length === 3 ? answer(fields[2]) : null;
  if (!from || !a || (kind === 'ask' && !name)) return `expected "${kind}: Serbian. = English. -> task -> Serbian. = English."`;
  const draft = { ...a, words: [], task: fields[1], line: from.sr[0], lineEn: from.en };
  return kind === 'ask' ? { kind, ...draft, speaker: name } : { kind: 'change', ...draft, ...(name && { card: name }) };
}
