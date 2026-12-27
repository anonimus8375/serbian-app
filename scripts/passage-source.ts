// Compiles content/passages/*.txt: longer texts to listen to and read, with questions.
// The format is described in docs/content-format.md.
import type { PassageFile } from '../src/content/passages.ts';
import { lineWith, passageId, sentencesOf } from '../src/content/passages.ts';
import { PassageAsk, type PassageEx, type Unit } from '../src/content/schema.ts';
import { CYRILLIC, NOT_SERBIAN } from '../src/content/validate.ts';
import { glossKey, segment } from '../src/engine/gloss.ts';
import type { Readings } from './grammar-tags.ts';
import { knownWords, MEANT } from './known-words.ts';

export class PassageError extends Error {}

/** Length in words, and how many words the course has not taught yet, by level. */
export const LIMITS = {
  a1: { words: [80, 120], fresh: 6 },
  a2: { words: [150, 240], fresh: 10 },
  b1: { words: [180, 320], fresh: 16 },
  b2: { words: [200, 400], fresh: 22 },
} as const;
/** More is a wall of text on a phone, and too long to hear in one go. */
const MAX_LINE = 70;
/** Shorter is no "longer dictation". */
export const DICTATION = { a1: [5, 13], a2: [7, 14], b1: [8, 16], b2: [9, 18] } as const;

export interface PassageInput {
  units: readonly Unit[];
  vocab: ReadonlyMap<string, { pos: string; lemma: string }>;
  isName: (word: string) => boolean;
  speakers: ReadonlySet<string>;
  readings: Readings;
}

/** Spelling only: quotes, capitals and punctuation don't count. */
const plain = (s: string) => ` ${wordsOf(s.toLowerCase()).join(' ')} `;

/**
 * The sentences that show the answer: those named after "@", or else the ones the explanation
 * quotes. Of several alike, the first; null if the text does not say it.
 */
export function evidenceOf(p: Pick<PassageEx, 'lines'>, why: string, named?: string): [number, number][] | string {
  const all = p.lines.flatMap((l, line) => sentencesOf(l.text).map((s, i) => ({ at: [line, i] as [number, number], text: plain(s) })));
  const quotes = named ? named.split(' / ') : [...why.matchAll(/“([^”]+)”/g)].flatMap((m) => m[1].split('…'));
  const found = new Map<string, [number, number]>();
  for (const q of quotes) {
    // A quote may run over several sentences.
    for (const s of sentencesOf(q.trim())) {
      const want = plain(s);
      if (!want.trim()) continue;
      const hit = all.find((x) => x.text === want) ?? all.find((x) => x.text.includes(want));
      if (hit) found.set(String(hit.at), hit.at);
      else if (named) return `the text does not say “${s}”`;
    }
  }
  const out = [...found.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // Of a long quote, the end is where the answer stands.
  return out.length ? out.slice(-3) : 'no sentence of the text shows it: name one after “ @ ”';
}

export const wordsOf = (text: string): string[] => [...text.matchAll(/\p{L}+(?:['’]\p{L}+)*/gu)].map(([w]) => w);

export function compilePassages(files: ReadonlyMap<string, string>, input: PassageInput, note?: (line: string) => void): PassageFile {
  const { units, vocab, isName, speakers, readings } = input;
  const { number, taught, relative, since } = knownWords(units, vocab, readings);
  const out: PassageFile = { texts: {}, forms: {} };
  const errors: string[] = [];

  for (const [file, text] of files) {
    const id = file.replace(/\.txt$/, '');
    const n = number.get(id);
    if (n === undefined) throw new PassageError(`content/passages/${file}: there is no unit ${id}`);
    const level = units[n].level;
    const has = (k: string) => (taught.get(k)?.unit ?? Infinity) <= n;
    const p: PassageEx = { id: passageId(id), type: 'passage', reviewed: true, title: '', titleEn: '', genre: '', about: '', lines: [], words: {}, lang: 'en', questions: [], dictation: [] };
    const names = new Set<string>();
    const groups: string[][] = [];
    const senses = new Set<string>();
    const evidence: (string | undefined)[] = [];
    let at = '';
    const fail = (m: string) => void errors.push(`content/passages/${file}${at}: ${m}`);

    text.split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      at = `:${i + 1}`;
      if (!line || line.startsWith('//')) return;
      const head = /^# (.+) \| (.+)$/.exec(line);
      if (head) return void ([, p.title, p.titleEn] = head);
      const m = /^([a-z]+)(?: ([a-z ]+))?: (.+)$/.exec(line);
      if (!m) return fail(`cannot read "${line.slice(0, 60)}"`);
      const [, key, rest, value] = m;
      if (key === 'kind') p.genre = value;
      else if (key === 'about') p.about = value;
      else if (key === 'questions') p.lang = value === 'sr' ? 'sr' : 'en';
      else if (key === 'new')
        for (const w of value.split(';')) {
          const [sr, en] = w.split(' = ').map((s) => s.trim());
          if (!sr || !en) return fail(`expected "word = meaning; …", got "${w}"`);
          // "sela! = sat down": the course teaches the same letters with another meaning (sela = of the village).
          const forms = sr.split(', ').map((w) => ({ key: glossKey(w.replace(/!$/, '')), sense: w.endsWith('!') }));
          groups.push(forms.map((f) => f.key));
          for (const f of forms) {
            p.words[f.key] = en;
            if (f.sense) senses.add(f.key);
          }
        }
      else if (key === 'cast')
        for (const c of value.split('; ')) {
          const [who, name] = c.split(' = ');
          if (!speakers.has(who) || !name) return fail(`expected "speaker = Name; …", got "${c}"`);
          p.cast = { ...p.cast, [who]: name };
        }
      else if (key === 'names') value.split(', ').forEach((w) => names.add(w));
      else if (key === 'dictate') p.dictation.push(value);
      else if (key === 'q') {
        const tags = (rest ?? '').split(' ').filter(Boolean);
        const ask = PassageAsk.safeParse(tags.find((t) => t !== 'ear'));
        const [question, answers] = value.split(' -> ');
        const [options, reason] = (answers ?? '').split(' :: ');
        const [why, named] = (reason ?? '').split(' @ ');
        if (!ask.success || !options || !why) return fail('expected "q [ear] gist|detail|inference|tone|intent: Question? -> right | wrong | wrong :: why"');
        p.questions.push({ ask: ask.data, ...(tags.includes('ear') && { ear: true as const }), question, options: options.split(' | ').map((o) => o.trim()), why, at: [] });
        evidence.push(named);
      } else {
        const eq = value.lastIndexOf(' = ');
        if (key !== 'text' && !speakers.has(key)) return fail(`unknown speaker "${key}"`);
        if (eq < 0) return fail('expected "Serbian. = English."');
        const sr = value.slice(0, eq).trim();
        if (wordsOf(sr).length > MAX_LINE) fail(`${wordsOf(sr).length} words in one paragraph (at most ${MAX_LINE})`);
        if (!wordsOf(sr).length) fail('a paragraph without words cannot be read aloud');
        p.lines.push({ ...(key !== 'text' && { speaker: key }), text: sr, translation: value.slice(eq + 3).trim() });
      }
    });
    at = '';
    p.questions.forEach((q, i) => {
      const shown = evidenceOf(p, q.why, evidence[i]);
      if (typeof shown === 'string') fail(`“${q.question}”: ${shown}`);
      else q.at = shown;
    });

    for (const [k, v] of Object.entries({ title: p.title, 'kind:': p.genre, 'about:': p.about })) if (!v) fail(`no ${k}`);
    const { words, fresh } = LIMITS[level];
    const count = p.lines.reduce((sum, l) => sum + wordsOf(l.text).length, 0);
    if (count < words[0] || count > words[1]) fail(`${count} words; ${level} needs ${words.join(' to ')}`);
    const dictionary = new Set(Object.values(p.words)).size;
    if (dictionary > fresh) fail(`${dictionary} new words; at most ${fresh}`);

    const serbian = [p.title, ...p.lines.map((l) => l.text), ...(p.lang === 'sr' ? p.questions.flatMap((q) => [q.question, ...q.options]) : [])].join('\n');
    const foreign = CYRILLIC.exec(text) ?? NOT_SERBIAN.exec(serbian);
    if (foreign) fail(`“${foreign[0]}”: standard Serbian in Latin letters only`);

    // Every word is known by this unit, in some form, or explained by the text itself.
    const used = new Set<string>();
    const early = new Set<string>();
    const known = (s: string, where: string) => {
      for (const seg of segment(s, (k) => has(k) || k in p.words)) {
        if (seg.key) {
          if (seg.key in p.words) used.add(seg.key);
          continue;
        }
        for (const w of wordsOf(seg.text)) {
          const key = glossKey(w);
          const lemma = relative(key, n);
          if (lemma) {
            if (MEANT.get(key) !== '') out.forms[key] ??= lemma;
            early.add(`${key}(${lemma})`);
          } else if (MEANT.get(key) !== '' && !isName(w) && !names.has(w)) fail(`"${w}" in ${where} is not taught by ${id}${since(key)}`);
        }
      }
    };
    p.lines.forEach((l) => known(l.text, `“${l.text.slice(0, 24)}…”`));
    if (p.lang === 'sr') for (const q of p.questions) [q.question, ...q.options].forEach((s) => known(s, `question “${q.question.slice(0, 24)}…”`));
    for (const g of groups) if (!g.some((w) => used.has(w))) fail(`"${g[0]}" is explained but the text does not use it`);
    for (const w of Object.keys(p.words)) {
      if (has(w) && !senses.has(w)) fail(`"${w}" is taught in ${units[taught.get(w)!.unit].id} already`);
    }
    for (const who of Object.keys(p.cast ?? {})) if (!p.lines.some((l) => l.speaker === who)) fail(`${who} does not speak here`);
    note?.(`${id}: ${count} words, ${dictionary} new · other forms: ${[...early].join(' ')}`);

    if (p.questions.length < 4 || p.questions.length > 6) fail(`${p.questions.length} questions; 4 to 6 needed`);
    if (!p.questions.some((q) => q.ear)) fail('no question by ear');
    if (p.questions.some((q, i) => q.ear && i > 0 && !p.questions[i - 1].ear)) fail('questions by ear come first');
    if (p.questions.filter((q) => !['gist', 'detail'].includes(q.ask)).length < 2) fail('needs two questions on inference, tone or intent');
    for (const q of p.questions) {
      if (new Set(q.options).size !== q.options.length || q.options.length !== 4) fail(`“${q.question}” needs 4 different options`);
    }
    const [short, long] = DICTATION[level];
    if (!p.dictation.length || p.dictation.length > 2) fail('one or two sentences to dictate');
    for (const d of p.dictation) {
      if (!lineWith(p, d)) fail(`the text does not say “${d}”`);
      const len = wordsOf(d).length;
      if (len < short || len > long) fail(`${len} words to dictate; ${short} to ${long} at ${level}: “${d}”`);
    }
    out.texts[id] = p;
  }
  if (errors.length) throw new PassageError(errors.join('\n  - '));
  out.forms = Object.fromEntries(Object.entries(out.forms).sort(([a], [b]) => a.localeCompare(b)));
  return out;
}
