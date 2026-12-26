// Two verbs together can be said in more than one way, and the course teaches them all:
// "Moram da idem" and "Moram ići", "Neću doći" and "Neću da dođem", "Kupiću" and "Ja ću da kupim",
// "Želim" and "Hoću", "Mana je što" and "Mana je to što". From one right sentence these rules write the others. Where the person of
// a verb or the place of the little words is in doubt, they write nothing.
import { normalize } from './answer.ts';
import { paradigm, readingsOf, type Cell, type Spec } from './forms.ts';

const set = (words: string) => new Set(words.split(' '));

const MODALS = set('moći morati hteti želeti smeti umeti voleti');
/** "Mora da je pas" is a guess, not a duty; "neću da mogu" nobody says. */
const ALONE = set('biti moći');
/** Little words that go with the second verb. */
const OBJECTS = set('me te ga ju nas vas ih mi ti mu joj nam vam im se');
const FUTURE = set('ću ćeš će ćemo ćete');
const JOINERS = set('i a ali pa ili jer');
/** Openings of a sentence with "je što" or "je to što" that has no second form. */
const NOT_TO = set('to ovo ono šta ko kako zašto gde šteta drago žao');
const AUXILIARY: Record<string, string[]> = {
  sam: ['1sg'], nisam: ['1sg'], bih: ['1sg'], si: ['2sg'], nisi: ['2sg'], je: ['3sg'], nije: ['3sg'], smo: ['1pl'], nismo: ['1pl'], bismo: ['1pl'],
  ste: ['2pl'], niste: ['2pl'], biste: ['2pl'], su: ['3pl'], nisu: ['3pl'], bi: ['2sg', '3sg', '3pl'],
};
const PRONOUN: Record<string, string> = { '1sg': 'Ja', '2sg': 'Ti', '1pl': 'Mi', '2pl': 'Vi' };

interface Token {
  word: string;
  text: string;
  /** Punctuation after it. */
  tail: string;
}

const tokens = (sentence: string): Token[] =>
  sentence.split(/\s+/).filter(Boolean).map((t) => {
    const text = t.replace(/[.,!?…:;”"]+$/, '');
    return { word: normalize(text), text, tail: t.slice(text.length) };
  });
const join = (list: Token[]) => {
  const s = list.map((t) => t.text + t.tail).join(' ');
  return s[0].toUpperCase() + s.slice(1);
};
const plain = (word: string, tail = ''): Token => ({ word, text: word, tail });
const who = (c: Cell) => `${c.person}${c.num}`;

function once(sentence: string, english: string, specs: Record<string, Spec>): string[] {
  // "She must be asleep" is a guess: only "mora da spava" says it.
  if (/\bmust(n't)? (be|have)\b/i.test(english)) return [];
  const t = tokens(sentence);
  const out: string[] = [];
  const read = (w: string) => readingsOf(specs, w).filter((r) => r.cell.kind === 'verb' && !r.cell.unsure);
  const form = (lemma: string, fits: (c: Cell) => boolean) => (specs[lemma] ? [...paradigm(lemma, specs[lemma])].find(([, cells]) => cells.some(fits))?.[0] : undefined);
  const infinitive = (lemma: string) => form(lemma, (c) => c.tense === 'inf' && !c.person);
  const present = (lemma: string, person: string) => form(lemma, (c) => c.tense === 'pres' && who(c) === person);
  /** First word of the clause that word i stands in. */
  const opening = (i: number) => {
    let k = i;
    while (k > 0 && !t[k - 1].tail && !JOINERS.has(t[k - 1].word) && t[k - 1].word !== 'da') k--;
    return k;
  };

  /** Is word m a modal? Then the persons it can stand for. */
  const modal = (m: number): { persons: string[]; past: boolean } | null => {
    if (m < 0) return null;
    const list = read(t[m].word).filter((r) => MODALS.has(r.lemma));
    const pres = list.filter((r) => r.cell.tense === 'pres').map((r) => who(r.cell));
    if (pres.length) return { persons: pres, past: false };
    if (!list.some((r) => r.cell.tense === 'past')) return null;
    // The past and "would" say who in the little verb.
    const aux = t.slice(opening(m), m + 2).map((x) => AUXILIARY[x.word]).find(Boolean);
    return aux ? { persons: aux, past: true } : null;
  };
  /** Goes back over "li" and the auxiliary: "možeš li", "hteo bih". */
  const modalBefore = (i: number) => {
    let m = i;
    if (t[m]?.word === 'li') m--;
    else if (t[m]?.word in AUXILIARY && /[oai]$/.test(t[m - 1]?.word ?? '')) m--;
    return m;
  };
  /** The little words can follow the modal at once: it opens the clause, or is one of them itself. */
  const hosts = (m: number, past: boolean) => !past && (FUTURE.has(t[m].word) || m - (t[m - 1]?.word === 'ne' ? 1 : 0) === opening(m));

  t.forEach((x, i) => {
    // "Mana je što je skupo", "Mana je to što je skupo"; not "Drago mi je što", "Šteta je što" or a question.
    if (x.word === 'je' && i > 0 && opening(i) === 0 && !x.tail && !OBJECTS.has(t[i - 1].word) && !NOT_TO.has(t[0].word)) {
      if (t[i + 1]?.word === 'što') out.push(join([...t.slice(0, i + 1), plain('to'), ...t.slice(i + 1)]));
      else if (t[i + 1]?.word === 'to' && !t[i + 1].tail && t[i + 2]?.word === 'što') out.push(join([...t.slice(0, i + 1), ...t.slice(i + 2)]));
    }
    // "Moram da idem" → "Moram ići"
    if (x.word === 'da' && i > 0 && !t[i - 1].tail && !x.tail) {
      const m = modalBefore(i - 1);
      const found = modal(m);
      let v = i + 1;
      while (t[v] && OBJECTS.has(t[v].word) && !t[v].tail) v++;
      const objects = t.slice(i + 1, v);
      const verb = found && t[v] && read(t[v].word).find((r) => r.cell.tense === 'pres' && found.persons.includes(who(r.cell)));
      const inf = verb && !ALONE.has(verb.lemma) && infinitive(verb.lemma);
      if (inf && (!objects.length || hosts(m, found.past))) out.push(join([...t.slice(0, i), ...objects, plain(inf, t[v].tail), ...t.slice(v + 1)]));
    }
    // "Moram ići" → "Moram da idem"
    const inf = read(x.word).find((r) => r.cell.tense === 'inf' && !r.cell.person);
    // Not when a second one follows: "Ja ću spavati i čitati".
    const list = t.slice(i + 1).some((y, n) => JOINERS.has(t[i + n].word) && read(y.word).some((r) => r.cell.tense === 'inf' && !r.cell.person));
    if (inf && i > 0 && !list && !ALONE.has(inf.lemma)) {
      let k = i - 1;
      while (k > 0 && OBJECTS.has(t[k].word) && !t[k].tail) k--;
      const objects = t.slice(k + 1, i);
      const m = modalBefore(k);
      const found = t[k].tail ? null : modal(m);
      // "Mogu" and "će" are two persons each: the English says which.
      const said = /\bI\b/.test(english) ? '1sg' : /\bthey\b/i.test(english) ? '3pl' : /\b(he|she|it)\b/i.test(english) ? '3sg' : '';
      const person = found && (found.persons.length === 1 ? found.persons[0] : found.persons.includes(said) ? said : undefined);
      const verb = person && (!objects.length || hosts(m, found.past)) && present(inf.lemma, person);
      if (verb) out.push(join([...t.slice(0, k + 1), plain('da'), ...objects, plain(verb, x.tail), ...t.slice(i + 1)]));
    }
    // "Kupiću hleb" → "Ja ću da kupim hleb"
    const future = read(x.word).find((r) => r.cell.tense === 'inf' && r.cell.person);
    if (future && !ALONE.has(future.lemma) && opening(i) === i && PRONOUN[who(future.cell)]) {
      const person = who(future.cell);
      const verb = present(future.lemma, person);
      let k = i + 1;
      while (!t[k - 1].tail && t[k] && OBJECTS.has(t[k].word)) k++;
      const objects = t.slice(i + 1, k);
      const little = /(ćemo|ćete|ćeš|ću)$/.exec(x.word)?.[1];
      const tail = objects.length ? objects.at(-1)!.tail : x.tail;
      if (verb && little) out.push(join([...t.slice(0, i), plain(i ? PRONOUN[person].toLowerCase() : PRONOUN[person]), plain(little), plain('da'), ...objects.map((o) => plain(o.text)), plain(verb, tail), ...t.slice(k)]));
    }
    // "Želim da platim", "Hoću da platim": only where the English says "want".
    if (/\bwants?\b/i.test(english)) {
      const from = read(x.word).find((r) => r.cell.tense === 'pres' && (r.lemma === 'želeti' || (r.lemma === 'hteti' && !FUTURE.has(x.word))));
      if (from) {
        const no = x.word.startsWith('ne');
        const other = from.lemma === 'želeti' ? hoću(who(from.cell)) : present('želeti', who(from.cell));
        const before = t[i - 1]?.word === 'ne';
        if (other && from.lemma === 'želeti') out.push(join([...t.slice(0, before ? i - 1 : i), plain(before ? other.replace(/^ho/, 'ne') : other, x.tail), ...t.slice(i + 1)]));
        else if (other) out.push(join([...t.slice(0, i), ...(no ? [plain('ne')] : []), plain(other, x.tail), ...t.slice(i + 1)]));
      }
    }
  });
  return out;
}

const hoću = (person: string): string | undefined => ({ '1sg': 'hoću', '2sg': 'hoćeš', '3sg': 'hoće', '1pl': 'hoćemo', '2pl': 'hoćete', '3pl': 'hoće' })[person];

const cache = new WeakMap<Record<string, Spec>, Map<string, string[]>>();

/** The other ways to say a right Serbian sentence; not the sentence itself. */
export function rephrase(sentence: string, english: string, specs: Record<string, Spec>): string[] {
  let known = cache.get(specs);
  if (!known) cache.set(specs, (known = new Map()));
  const key = `${english}|${sentence}`;
  let out = known.get(key);
  if (!out) {
    const found = new Set([sentence]);
    // Twice: "Želim da platim" → "Hoću da platim" → "Hoću platiti".
    for (let round = 0; round < 2; round++) for (const s of [...found]) for (const o of once(s, english, specs)) found.add(o);
    found.delete(sentence);
    known.set(key, (out = [...found]));
  }
  return out;
}
