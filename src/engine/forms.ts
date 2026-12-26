// The forms of a Serbian word: which case, number, gender, person or tense "gradu" is.
//
// Nothing here is guessed at run time. `content/forms.txt` lists every word that does not follow the
// rules below, `npm run content` checks that the forms used in the course come out right, and
// a form the rules are not sure of is marked, so that nobody is taught something wrong from it.

export type Case = 'nom' | 'gen' | 'dat' | 'acc' | 'voc' | 'ins';
export type Gender = 'm' | 'f' | 'n';

/** One thing a form can be. Dative and locative always look the same: both are 'dat'. */
export interface Cell {
  kind: 'noun' | 'adj' | 'verb' | 'pron' | 'num';
  case?: Case;
  num?: 'sg' | 'pl';
  gender?: Gender;
  person?: 1 | 2 | 3;
  /** Verbs. */
  tense?: 'inf' | 'pres' | 'past' | 'imp' | 'pass' | 'aor' | 'adv' | 'fut' | 'cond';
  /** Adjectives and pronouns before a living man or animal: vidim dobrog druga. */
  living?: boolean;
  degree?: 'comp' | 'sup';
  /** The rules give this form, but the course never uses it: not solid enough to explain with. */
  unsure?: boolean;
}

/** What `content/forms.json` says about a word: part of speech, gender, and what is irregular. */
export type Spec = string;

export type Paradigm = Map<string, Cell[]>;

const VOWEL = /[aeiou]/;
/** The r in prst and vršnjak is a syllable too. */
const syllables = (w: string) => (w.match(/[aeiou]|(?<![aeiou])r(?![aeiou])/g) ?? []).length;
const SOFT = /(č|ć|š|ž|đ|dž|j|lj|nj|c|št|žd)$/;
/** k, g, h before -i: Srbin → Srbi, but vojnik → vojnici, knjiga → knjizi. */
export const sibilant = (stem: string) => stem.replace(/[td]?k$/, 'c').replace(/g$/, 'z').replace(/h$/, 's');
/** k, g, h, c before -e: vojnik → vojniče. */
const palatal = (stem: string) => stem.replace(/k$/, 'č').replace(/g$/, 'ž').replace(/h$/, 'š').replace(/c$/, 'č').replace(/z$/, 'ž');
/** Consonants before -j: smrt + ju → smrću. */
function jotted(stem: string): string {
  return stem
    .replace(/st$/, 'šć').replace(/zd$/, 'žđ').replace(/t$/, 'ć').replace(/d$/, 'đ').replace(/([bpmv])$/, '$1lj')
    .replace(/sn$/, 'šnj').replace(/zn$/, 'žnj').replace(/([^lnš])n$/, '$1nj').replace(/^n$/, 'nj').replace(/l$/, 'lj').replace(/s$/, 'š').replace(/z$/, 'ž');
}

/** "pos=noun g=m stem=ps living" → its parts. */
function parse(spec: Spec): Record<string, string> {
  return Object.fromEntries(spec.split(' ').map((p) => [p.split('=')[0], p.split('=')[1] ?? 'yes']));
}

class Forms {
  readonly map: Paradigm = new Map();
  add(form: string | undefined, cell: Cell) {
    for (const f of (form ?? '').split('/')) {
      if (!f) continue;
      const list = this.map.get(f) ?? [];
      list.push(cell);
      this.map.set(f, list);
    }
  }
}

function noun(lemma: string, o: Record<string, string>, out: Forms) {
  const add = (c: Case, num: 'sg' | 'pl', form: string | undefined, unsure = false) =>
    out.add(form, { kind: 'noun', gender: o.g as Gender, case: c, num, ...(unsure && { unsure }) });
  const g = o.g as Gender;
  if (o.adj) return declined(lemma, o, out);
  if (o.indecl) {
    for (const c of ['nom', 'gen', 'dat', 'acc', 'ins'] as const) for (const n of ['sg', 'pl'] as const) add(c, n, lemma);
    return;
  }
  const plural = (nom: string, gen: string | undefined, dat: string, acc: string) => {
    add('nom', 'pl', nom);
    add('voc', 'pl', nom);
    add('acc', 'pl', acc);
    add('gen', 'pl', gen, !o.gpl);
    add('dat', 'pl', dat);
    add('ins', 'pl', dat);
  };
  const fem = /a$/.test(lemma);
  // Only plural: vrata, pantalone, leđa.
  if (o.only) {
    const stem = o.stem ?? lemma.slice(0, -1);
    // vesti, stvari, grudi
    if (g === 'f' && /i$/.test(lemma)) plural(lemma, lemma, `${lemma}ma`, lemma);
    else if (g === 'f') plural(lemma, o.gpl ?? `${stem}a`, `${stem}ama`, lemma);
    else if (g === 'n') plural(lemma, o.gpl ?? `${stem}a`, `${stem}ima`, lemma);
    else plural(lemma, o.gpl ?? `${o.stem ?? stem}a`, `${lemma}ma`, `${o.stem ?? stem}e`);
    return;
  }
  add('nom', 'sg', lemma);
  if (fem) {
    // kuća, and men too: tata, kolega, vozdija.
    const stem = lemma.slice(0, -1);
    const dat = o.dat ?? `${o.hard ? stem : sibilant(stem)}i`;
    add('gen', 'sg', `${stem}e`);
    add('dat', 'sg', dat, !!o.datq);
    add('acc', 'sg', `${stem}u`);
    add('voc', 'sg', o.voc ?? `${stem}${/ic$/.test(stem) ? 'e' : 'o'}`, !o.voc);
    add('ins', 'sg', `${stem}om`);
    if (o.pli) plural(`${stem}i`, `${stem}a`, `${stem}ima`, `${stem}e`);
    else if (!o.sg) plural(`${o.pl ?? stem}e`, o.gpl ?? `${stem}a`, `${o.pl ?? stem}ama`, `${o.pl ?? stem}e`);
    return;
  }
  if (g === 'f') {
    // stvar, noć, ljubav
    const stem = o.stem ?? lemma;
    for (const c of ['gen', 'dat', 'voc'] as const) add(c, 'sg', `${stem}i`);
    add('acc', 'sg', lemma);
    add('ins', 'sg', o.ins ?? `${/(č|ć|š|ž|đ)$/.test(stem) ? stem : /[rj]$/.test(stem) ? stem.replace(/j$/, '') + 'j' : jotted(stem) + (/(st|zd|t|d|l|n|[bpmv]|s|z)$/.test(stem) ? '' : 'j')}u`, !o.ins);
    add('ins', 'sg', `${stem}i`);
    if (!o.sg) plural(`${stem}i`, `${stem}i`, `${stem}ima`, `${stem}i`);
    return;
  }
  if (g === 'n') {
    const stem = o.stem ?? lemma.slice(0, -1);
    add('voc', 'sg', lemma);
    add('acc', 'sg', lemma);
    add('gen', 'sg', `${stem}a`);
    add('dat', 'sg', `${stem}u`);
    add('ins', 'sg', `${stem}${/o$/.test(lemma) || (o.stem && !SOFT.test(o.stem)) ? 'om' : 'em'}`);
    if (o.sg) return;
    const pl = o.pl ?? stem;
    if (pl.endsWith('!')) return; // dete → deca: a word of its own
    plural(`${pl}a`, o.gpl ?? `${pl}a`, `${pl}ima`, `${pl}a`);
    return;
  }
  // Masculine: grad, muž, otac, Marko
  const stem = o.stem ?? (/[oe]$/.test(lemma) && !o.foreign ? lemma.slice(0, -1) : /i$/.test(lemma) ? `${lemma}j` : lemma);
  add('gen', 'sg', `${stem}a`);
  add('dat', 'sg', `${stem}u`);
  add('acc', 'sg', o.living ? `${stem}a` : lemma);
  add('ins', 'sg', o.ins ?? `${stem}${SOFT.test(stem) ? 'em' : 'om'}`);
  add('voc', 'sg', o.voc ?? (/[oe]$/.test(lemma) ? lemma : SOFT.test(stem) && !/c$/.test(stem) ? `${stem}u` : `${palatal(stem)}e`), !o.voc);
  if (o.sg) return;
  const long = o.ov !== undefined ? o.ov !== 'no' : syllables(lemma) <= 1 && !o.pl;
  if (long) {
    const p = o.ov && o.ov !== 'yes' ? o.ov : `${stem}${SOFT.test(stem) ? 'ev' : 'ov'}`;
    plural(`${p}i`, o.gpl ?? `${p}a`, `${p}ima`, `${p}e`);
  } else {
    const p = o.pl ?? stem;
    plural(`${o.hard ? p : sibilant(p)}i`, o.gpl ?? `${p}a`, `${o.hard ? p : sibilant(p)}ima`, `${p}e`);
  }
}

/** Nouns that decline like adjectives: Hrvatska → u Hrvatskoj, zaposleni → zaposlenog. */
function declined(lemma: string, o: Record<string, string>, out: Forms) {
  const like = new Forms();
  agree(lemma.slice(0, -1), lemma, like, {}, 'noun');
  for (const [form, cells] of like.map)
    for (const c of cells) if (c.gender === o.g && !(o.sg && c.num === 'pl') && (!c.living || o.living) && (form !== lemma || c.case !== 'acc' || !o.living)) out.add(form, { ...c, living: undefined });
}

const AGREE: [Case, 'sg' | 'pl', Gender, string, boolean?][] = [
  ['nom', 'sg', 'f', 'a'], ['gen', 'sg', 'f', 'e'], ['dat', 'sg', 'f', 'oj'], ['acc', 'sg', 'f', 'u'], ['ins', 'sg', 'f', 'om'],
  ['gen', 'sg', 'm', 'og'], ['gen', 'sg', 'm', 'oga'], ['acc', 'sg', 'm', 'og', true], ['dat', 'sg', 'm', 'om'], ['dat', 'sg', 'm', 'ome'], ['ins', 'sg', 'm', 'im'],
  ['nom', 'sg', 'n', 'o'], ['acc', 'sg', 'n', 'o'], ['gen', 'sg', 'n', 'og'], ['dat', 'sg', 'n', 'om'], ['dat', 'sg', 'n', 'ome'], ['ins', 'sg', 'n', 'im'],
  ['nom', 'pl', 'm', 'i'], ['nom', 'pl', 'f', 'e'], ['nom', 'pl', 'n', 'a'], ['acc', 'pl', 'm', 'e'], ['acc', 'pl', 'f', 'e'], ['acc', 'pl', 'n', 'a'],
  ...(['m', 'f', 'n'] as const).flatMap((g): [Case, 'pl', Gender, string][] => [['gen', 'pl', g, 'ih'], ['dat', 'pl', g, 'im'], ['ins', 'pl', g, 'im'], ['dat', 'pl', g, 'ima'], ['ins', 'pl', g, 'ima']]),
];

/** Endings of an adjective on a stem: nov-a, vruć-e, stariji. */
function agree(stem: string, base: string | undefined, out: Forms, more: Partial<Cell> = {}, kind: Cell['kind'] = 'adj') {
  const soft = SOFT.test(stem);
  const add = (form: string, c: Case, num: 'sg' | 'pl', gender: Gender, living?: boolean) =>
    out.add(form, { kind, case: c, num, gender, ...(living && { living }), ...more });
  if (base !== undefined) {
    add(base, 'nom', 'sg', 'm');
    add(base, 'acc', 'sg', 'm');
  }
  if (kind === 'adj' && base !== `${stem}i`) {
    add(`${stem}i`, 'nom', 'sg', 'm');
    add(`${stem}i`, 'acc', 'sg', 'm');
  }
  for (const [c, num, gender, end, living] of AGREE) {
    const e = soft && gender !== 'f' && num === 'sg' ? end.replace(/^o/, 'e') : end;
    add(stem + e, c, num, gender, living);
  }
}

/** The comparative without its ending: nov → novij, drag → draž. */
function comparative(stem: string, o: Record<string, string>): string {
  return o.comp ?? `${stem}ij`;
}

function adjective(lemma: string, o: Record<string, string>, out: Forms) {
  if (o.indecl) {
    for (const c of ['nom', 'gen', 'dat', 'acc', 'ins'] as const) for (const num of ['sg', 'pl'] as const) for (const gender of ['m', 'f', 'n'] as const) out.add(lemma, { kind: 'adj', case: c, num, gender });
    return;
  }
  const stem = o.stem ?? lemma.replace(/[aeio]$/, '');
  agree(stem, /[aeo]$/.test(lemma) && !/[ae]o$/.test(lemma) ? undefined : lemma, out);
  if (o.nocomp) return;
  const comp = comparative(stem, o);
  const unsure = o.comp ? {} : { unsure: true };
  agree(comp, `${comp}i`, out, { degree: 'comp', ...unsure });
  agree(`naj${comp}`, `naj${comp}i`, out, { degree: 'sup', ...unsure });
}

function verb(lemma: string, o: Record<string, string>, out: Forms) {
  const inf = o.inf ?? lemma.replace(/ se$/, '');
  out.add(inf, { kind: 'verb', tense: 'inf' });
  // Present: first person, "radim" → rad-i-.
  const first = o.pres ?? present(inf);
  const base = first.slice(0, -1);
  const pres = (form: string, person: 1 | 2 | 3, num: 'sg' | 'pl') => out.add(form, { kind: 'verb', tense: 'pres', person, num });
  pres(first, 1, 'sg');
  pres(`${base}š`, 2, 'sg');
  pres(base, 3, 'sg');
  pres(`${base}mo`, 1, 'pl');
  pres(`${base}te`, 2, 'pl');
  const stem = base.slice(0, -1);
  const they = o.they ?? (base.endsWith('a') ? `${base}ju` : base.endsWith('i') ? `${stem}e` : `${/(k|g|h|č|ž|š)$/.test(stem) && /ći$/.test(inf) ? (o.hard ?? stem) : stem}u`);
  pres(they, 3, 'pl');
  // Past: rad-i-o, rad-i-la.
  const past = o.past ?? inf.replace(/ti$/, '');
  if (past !== 'no') {
    const m = o.pastm ?? (VOWEL.test(past.at(-1)!) ? `${past}o` : `${past}ao`);
    const l = (end: string, num: 'sg' | 'pl', gender: Gender) => out.add(past + end, { kind: 'verb', tense: 'past', num, gender });
    out.add(m, { kind: 'verb', tense: 'past', num: 'sg', gender: 'm' });
    l('la', 'sg', 'f');
    l('lo', 'sg', 'n');
    l('li', 'pl', 'm');
    l('le', 'pl', 'f');
    l('la', 'pl', 'n');
  }
  // Command: radi, gledaj, piši.
  const imp = o.imp ?? (/ju$/.test(they) ? they.slice(0, -1) : /[aeiou]je$/.test(they) ? they.slice(0, -1) : `${sibilant(they.slice(0, -1))}i`);
  if (imp !== 'no') {
    out.add(imp, { kind: 'verb', tense: 'imp', person: 2, num: 'sg' });
    out.add(`${imp}te`, { kind: 'verb', tense: 'imp', person: 2, num: 'pl' });
    out.add(`${imp}mo`, { kind: 'verb', tense: 'imp', person: 1, num: 'pl' });
  }
  out.add(`${they}ći`, { kind: 'verb', tense: 'adv' });
  // -n / -t: zatvoren, napisan, uzet. Only where the course says so or the pattern is safe.
  const pass = o.pass ?? (/stati$/.test(inf) ? undefined : /ati$/.test(inf) ? `${inf.slice(0, -2)}n` : /nuti$/.test(inf) ? `${inf.slice(0, -2)}t` : /iti$/.test(inf) ? `${jotted(inf.slice(0, -3))}en` : undefined);
  if (pass && pass !== 'no') agree(pass, pass, out, { tense: 'pass', ...(o.pass || /ati$/.test(inf) ? {} : { unsure: true }) }, 'verb');
  // The future written as one word: radiću.
  const fut = /ti$/.test(inf) ? inf.slice(0, -2) : undefined;
  if (fut) (['ću', 'ćeš', 'će', 'ćemo', 'ćete', 'će'] as const).forEach((e, i) => out.add(`${fut}${e}`, { kind: 'verb', tense: 'inf', person: ((i % 3) + 1) as 1 | 2 | 3, num: i < 3 ? 'sg' : 'pl' }));
  // rekoh, reče, rekosmo: only the forms the course teaches.
  for (const [i, f] of (o.aor ?? '').split(',').entries()) if (f && f !== '-') out.add(f, { kind: 'verb', tense: 'aor', person: ((i % 3) + 1) as 1 | 2 | 3, num: i < 3 ? 'sg' : 'pl' });
}

/** The regular present of an infinitive: what most verbs with this ending do. */
export function present(inf: string): string {
  if (/(ov|iv)ati$/.test(inf)) return `${inf.slice(0, -5)}ujem`;
  if (/isati$/.test(inf)) return `${inf.slice(0, -4)}šem`;
  if (/ati$/.test(inf)) return `${inf.slice(0, -2)}m`;
  if (/nuti$/.test(inf)) return `${inf.slice(0, -3)}em`;
  if (/iti$/.test(inf) || /eti$/.test(inf)) return `${inf.slice(0, -3)}im`;
  return `${inf.slice(0, -2)}em`;
}

/** "nom:ja acc:mene/me …" for pronouns and numbers, written out in content/forms.txt. */
function listed(spec: Spec, kind: Cell['kind'], out: Forms) {
  for (const part of spec.split(' ')) {
    const m = /^([a-z0-9.]+):(.+)$/.exec(part);
    if (!m) continue;
    const cell: Cell = { kind };
    for (const f of m[1].split('.')) {
      if (/^(nom|gen|dat|acc|voc|ins)$/.test(f)) cell.case = f as Case;
      else if (f === 'sg' || f === 'pl') cell.num = f;
      else if (/^[mfn]$/.test(f)) cell.gender = f as Gender;
      else if (/^[123]$/.test(f)) cell.person = Number(f) as 1 | 2 | 3;
      else if (f === 'living') cell.living = true;
      else cell.tense = f as Cell['tense'];
    }
    out.add(m[2], cell);
  }
}

const cache = new Map<string, Paradigm>();

/** Every form of a word, with what each can be. */
export function paradigm(lemma: string, spec: Spec): Paradigm {
  const key = `${lemma}|${spec}`;
  let p = cache.get(key);
  if (p) return p;
  const out = new Forms();
  const o = parse(spec);
  if (/(^| )[a-z0-9.]+:/.test(spec)) listed(spec, (o.pos as Cell['kind']) ?? 'pron', out);
  else if (o.pos === 'noun') noun(lemma, o, out);
  else if (o.pos === 'adj') adjective(lemma, o, out);
  else if (o.pos === 'verb') verb(lemma, o, out);
  else if (o.pos === 'pron') {
    agree(o.stem ?? lemma, lemma, out, {}, 'pron');
    // mojeg → mog, svojem → svom
    if (/^(moj|tvoj|svoj)$/.test(lemma)) {
      const s = lemma.slice(0, -1);
      for (const gender of ['m', 'n'] as const) {
        out.add(`${s}g/${s}ga`, { kind: 'pron', case: 'gen', num: 'sg', gender });
        out.add(`${s}m/${s}me`, { kind: 'pron', case: 'dat', num: 'sg', gender });
      }
      out.add(`${s}g/${s}ga`, { kind: 'pron', case: 'acc', num: 'sg', gender: 'm', living: true });
    }
  }
  cache.set(key, (p = out.map));
  return p;
}

// ---------- Looking a form up ----------

export interface Reading {
  lemma: string;
  cell: Cell;
}

type Book = Map<string, { words: [string, Spec][]; forms?: Map<string, Reading[]> }>;
const books = new WeakMap<Record<string, Spec>, Book>();

/**
 * Everything a form can be. All 72,000 forms at once would keep a phone busy, so words are
 * spelled out letter by letter, the first time a word with that letter is looked up.
 */
export function readingsOf(specs: Record<string, Spec>, word: string): Reading[] {
  let book = books.get(specs);
  if (!book) {
    books.set(specs, (book = new Map()));
    for (const [key, spec] of Object.entries(specs)) {
      // "ja" is under m and n too: mene, mnom; "dobar" under b: bolji.
      const letters = new Set([key[0], ...[...spec.matchAll(/(?:(?:^| )(?!pos|g=)[a-z0-9.]+[:=]|[/,])([a-zčćšžđ])/g)].map((m) => m[1])]);
      for (const l of letters) (book.get(l) ?? book.set(l, { words: [] }).get(l)!).words.push([key.replace(/#\d$/, ''), spec]);
    }
  }
  const under = (letter: string): Reading[] => {
    const page = book.get(letter);
    if (!page) return [];
    if (!page.forms) {
      page.forms = new Map();
      for (const [lemma, spec] of page.words)
        for (const [form, cells] of paradigm(lemma, spec)) {
          const list = page.forms.get(form) ?? page.forms.set(form, []).get(form)!;
          for (const cell of cells) list.push({ lemma, cell });
        }
    }
    return page.forms.get(word) ?? [];
  };
  const own = under(word[0]);
  // "najbolji" is with "bolji".
  return word.startsWith('naj') && word.length > 5 && word[3] !== 'n' ? [...own, ...under(word[3])] : own;
}
