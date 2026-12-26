// Turns content/forms.txt and the vocabulary into content/forms.json: for every word that
// changes its form, how it does (see src/engine/forms.ts).
import type { VocabEntry } from '../src/content/schema.ts';
import { paradigm, sibilant, type Spec } from '../src/engine/forms.ts';

export class FormsError extends Error {}

const KIND: Partial<Record<VocabEntry['pos'], string>> = { noun: 'noun', verb: 'verb', adjective: 'adj', pronoun: 'pron', numeral: 'num' };
/** Adjectives that lose the -a-: umoran → umorna. */
const fleeting = (w: string) => w.length > 4 && /[^aeiou](an|a[kr])$/.test(w) && w.slice(0, -2) + w.at(-1);

function readRules(text: string) {
  const living = new Set<string>();
  const rules = { nouns: new Map<string, string>(), adjectives: new Map<string, string>(), verbs: new Map<string, string>(), others: new Map<string, string>(), extra: new Map<string, string>() };
  let section = '';
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith('## ')) return void (section = line.slice(3));
    if (!line || line.startsWith('#')) return;
    if (section === 'living') return void line.split(/\s+/).forEach((w) => living.add(w));
    const into = rules[section as keyof typeof rules];
    const at = line.indexOf(' = ');
    if (!into || at < 0) throw new FormsError(`content/forms.txt line ${i + 1}: "${line}"`);
    const word = line.slice(0, at);
    if (into.has(word)) throw new FormsError(`content/forms.txt line ${i + 1}: "${word}" is here twice`);
    into.set(word, line.slice(at + 3).trim());
  });
  return { living, ...rules };
}

/** `used`: every word form that occurs in the course. */
export function compileForms(text: string, vocab: readonly VocabEntry[], used: ReadonlySet<string>): Record<string, Spec> {
  const { living, nouns, adjectives, verbs, others, extra } = readRules(text);
  const out: Record<string, Spec> = {};
  const add = (lemma: string, spec: string) => {
    if (/(^| )skip( |$)/.test(spec)) return;
    // The same word with two jobs (mlada: adjective, noun) keeps both.
    let key = lemma;
    for (let n = 2; out[key] && out[key] !== spec; n++) key = `${lemma}#${n}`;
    out[key] = spec;
  };
  for (const [word, rule] of others) add(word, /^(pron|num|verb) /.test(rule) ? rule.replace(/^(\w+)/, 'pos=$1') : `pos=pron ${rule}`);
  
  for (const v of vocab) {
    const lemma = v.lemma.replace(/ se$/, '').toLowerCase();
    const kind = KIND[v.pos];
    if (!kind || lemma.includes(' ')) continue;
    // A line under "extra" wins over the rules for the same kind of word.
    if (extra.get(lemma)?.startsWith(`pos=${kind}`)) continue;
    if (kind === 'noun') {
      let rule = nouns.get(lemma) ?? '';
      if (!v.gender && !/g=/.test(rule)) continue;
      const men = living.has(lemma) ? ' living' : '';
      const only = !/stem=|only|skip/.test(rule) && v.gender === 'f' && /e$/.test(lemma) ? ' only' : !/skip|adj|indecl/.test(rule) && v.gender === 'n' && /a$/.test(lemma) ? ' only' : !/skip|adj/.test(rule) && v.gender === 'm' && /[^aeiou]i$/.test(lemma) && !FOREIGN_I.has(lemma) ? ' only' : v.gender === 'f' && /i$/.test(lemma) && !/skip/.test(rule) ? ' only' : '';
      // otac → oca, gledalac → gledaoca, krastavac → krastavca
      if (!/stem=/.test(rule) && v.gender === 'm' && /[^aeiou]?[^aeiou]ac$|[aeiou][^aeiou]ac$/.test(lemma)) rule += ` stem=${lemma.slice(0, -2).replace(/([aeiou])l$/, '$1o')}c gpl=${lemma}a`;
      // ruci, muzici: only if the course uses it, otherwise nobody can be sure (mački, not mačci).
      const dat = `${sibilant(lemma.slice(0, -1))}i`;
      if (/[kgh]a$/.test(lemma) && !/hard|adj/.test(rule)) rule += used.has(`${lemma.slice(0, -1)}i`) ? ' hard' : used.has(dat) ? '' : ' datq';
      add(lemma, `pos=noun g=${/g=(\w)/.exec(rule)?.[1] ?? v.gender}${men}${only} ${rule.replace(/ ?g=\w/, '')}`.replace(/\s+/g, ' ').trim());
    } else if (kind === 'adj') {
      const rule = adjectives.get(lemma) ?? '';
      const stem = !/stem=|indecl/.test(rule) && fleeting(lemma);
      add(lemma, `pos=adj ${stem ? `stem=${stem} ` : ''}${rule}`.trim());
    } else if (kind === 'verb') {
      // Doing or getting it done: engine/explain.ts tells the two apart.
      const aspect = v.aspect === 'perfective' ? ' pf' : v.aspect === 'imperfective' ? ' ipf' : '';
      add(lemma, `pos=verb${aspect} ${verbs.get(lemma) ?? ''}`.trim());
    } else if (!others.has(lemma) && kind === 'num' && /i$/.test(lemma) && !/^(tri|četiri)$/.test(lemma)) add(lemma, 'pos=adj nocomp');
  }
  for (const [word, rule] of extra) add(word, rule);
  return out;
}

const FOREIGN_I = new Set(['taksi', 'hobi', 'alibi', 'žiri', 'rijaliti', 'selfi', 'kombi']);

/** Every form the course's words can take → what it can be. */
export function allForms(specs: Record<string, Spec>): Map<string, { lemma: string; cells: ReturnType<typeof paradigm> extends Map<string, infer C> ? C : never }[]> {
  const all = new Map<string, { lemma: string; cells: never }[]>();
  for (const [key, spec] of Object.entries(specs)) {
    const lemma = key.replace(/#\d$/, '');
    for (const [form, cells] of paradigm(lemma, spec)) all.set(form, [...(all.get(form) ?? []), { lemma, cells: cells as never }]);
  }
  return all;
}
