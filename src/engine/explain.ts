// What went wrong in an answer: which words, and why where that is certain.
//
// The rule for this file: say nothing rather than something that might be false. A reason is
// given only when the right word can be read in one way here (the preposition before it, the
// noun it goes with, a form that is only one case) and the learner's word can't be read so.
// Otherwise the word is marked and that is all.
import type { Course } from '../content/course.ts';
import type { Exercise } from '../content/schema.ts';
import { written } from '../content/names.ts';
import { wordsAt } from '../content/spiral.ts';
import { fillGap } from '../content/texts.ts';
import { foldDiacritics } from './answer.ts';
import { rightSentences, serbianContext } from './evaluate.ts';
import { readingsOf, type Case, type Cell, type Reading } from './forms.ts';
import { glossKey } from './gloss.ts';
import { LOOSE_SR, stems, wordIndex, type Word } from './nearmiss.ts';
import { sayings } from './serbian.ts';

export interface MistakeNote {
  /** What the learner wrote; missing when the word was left out. */
  wrong?: string;
  right?: string;
  /** Why, with Serbian between asterisks. Empty: only the card is offered. */
  text: string;
  /** Grammar card that explains it. */
  card?: string;
}

export interface Explanation {
  /** The right answer in pieces; `off` marks the words the learner got wrong or left out. */
  shown: { text: string; off: boolean }[];
  notes: MistakeNote[];
}

interface Token {
  text: string;
  word: string;
  at: number;
  /** Punctuation between the word before and this one. */
  cut: boolean;
}

/** At most this many reasons at once: more would not be read. */
const MOST_NOTES = 2;
/** With more words wrong than this the sentence wasn't known: explaining endings would miss the point. */
const MOST_WRONG = 4;

const SUBJECTS = new Set('ja ti on ona ono mi vi oni one'.split(' '));

function tokensOf(sentence: string): Token[] {
  let end = 0;
  return wordsAt(sentence).map(({ text, at }) => {
    const cut = /[.,!?;:…–—"„“”()]/.test(sentence.slice(end, at));
    end = at + text.length;
    return { text, word: glossKey(text), at, cut };
  });
}

const fold = (w: string) => foldDiacritics(w.replace(/['’]/g, '')).replaceAll('dj', 'd');

/** Pairs of equal words in the same order: the longest there are. */
function common(a: readonly string[], b: readonly string[]): [number, number][] {
  const len = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const out: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) out.push([i++, j++]);
    else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  return out;
}

interface Difference {
  /** Right word → the learner's word in its place. */
  pairs: [number, number][];
  missing: number[];
  extra: number[];
}

function difference(given: readonly Token[], want: readonly Token[], akin: (g: string, w: string) => number): Difference {
  const [g, w] = [given.map((t) => fold(t.word)), want.map((t) => fold(t.word))];
  const same = common(g, w);
  const [gLeft, wLeft] = [new Set(g.keys()), new Set(w.keys())];
  for (const [i, j] of same) {
    gLeft.delete(i);
    wLeft.delete(j);
  }
  // The place of a word: how many shared words come before it.
  const placeG = (i: number) => same.filter(([a]) => a < i).length;
  const placeW = (j: number) => same.filter(([, b]) => b < j).length;
  // The right word in another place is a matter of order, not a wrong word.
  for (const j of [...wLeft]) {
    const i = [...gLeft].find((k) => g[k] === w[j]);
    if (i === undefined) continue;
    gLeft.delete(i);
    wLeft.delete(j);
  }
  const options = [...wLeft].flatMap((j) => [...gLeft].map((i) => ({ i, j, score: akin(given[i].word, want[j].word) + (placeG(i) === placeW(j) ? 3 : 0) })));
  options.sort((a, b) => b.score - a.score || a.j - b.j || a.i - b.i);
  const pairs: [number, number][] = [];
  for (const { i, j, score } of options) {
    if (score < 3 || !gLeft.has(i) || !wLeft.has(j)) continue;
    pairs.push([j, i]);
    gLeft.delete(i);
    wLeft.delete(j);
  }
  pairs.sort((a, b) => a[0] - b[0]);
  // "Ja" said or not said: never a mistake by itself.
  // But "mi" and "ti" inside a sentence are "to me" and "to you".
  const subject = (list: readonly Token[], i: number) => SUBJECTS.has(list[i].word) && (!/^(mi|ti)$/.test(list[i].word) || i === 0 || list[i].cut);
  return { pairs, missing: [...wLeft].filter((j) => !subject(want, j)), extra: [...gLeft].filter((i) => !subject(given, i)) };
}

const startsAlike = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
};

/** One letter changed, added, dropped or swapped. */
function slip(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
  const i = startsAlike(a, b);
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

// ---------- What the words around it ask for ----------

const PREPOSITIONS: Record<string, Case[]> = Object.fromEntries(
  (
    [
      ['gen', 'iz od do kod bez pre posle nakon oko pored kraj blizu ispred iza iznad ispod preko protiv zbog umesto osim tokom usred između radi van izvan duž širom povodom putem unutar'],
      ['dat', 'prema ka k uprkos zahvaljujući nasuprot o pri'],
      ['acc', 'kroz uz niz'],
      ['dat acc', 'u na po'],
      ['acc ins', 'za pod pred nad među'],
      ['ins gen', 'sa s'],
    ] as const
  ).flatMap(([cases, words]) => words.split(' ').map((w) => [w, cases.split(' ') as Case[]])),
);
/** Prepositions whose -u, -i form is called dative; after u, na, o, po it is the locative. */
const TRUE_DATIVE = new Set('prema ka k uprkos zahvaljujući nasuprot'.split(' '));
/** After these the genitive or instrumental says where something is (card "position"). */
const POSITION = new Set('između iznad ispod ispred iza pod nad pred među'.split(' '));
const WHERE = new Set('pored blizu ispred iza'.split(' '));

const PAUCAL = new Set('dva dve tri četiri oba obe'.split(' '));
const MANY = new Set(
  'pet šest sedam osam devet deset jedanaest dvanaest trinaest četrnaest petnaest šesnaest sedamnaest osamnaest devetnaest dvadeset trideset četrdeset pedeset šezdeset sedamdeset osamdeset devedeset sto dvesta trista četiristo petsto šeststo sedamsto osamsto devetsto'.split(' '),
);
const AMOUNT = new Set('mnogo puno malo koliko nekoliko dosta dovoljno previše premalo toliko više manje kilo kila litar litra pola flaša flašu flaše čaša čašu čaše šolja šolju parče parčeta kutija kutiju kesa kesu porcija porciju kašika kašiku'.split(' '));
const DEGREE = new Set('jako vrlo baš tako još mnogo previše dosta malo sasvim potpuno'.split(' '));

const TIMES = new Set('dan sat noć minut trenutak ponedeljak utorak sreda četvrtak petak subota nedelja podne ponoć jutro veče mesec godina vikend leto zima jesen proleće'.split(' '));
const MONTHS = new Set('januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split(' '));
const GOING = new Set('ići otići doći poći stići putovati krenuti voziti odvesti dovesti voditi povesti vratiti svratiti preseliti seliti ući odneti doneti poslati staviti otputovati leteti trčati'.split(' '));
/** Verbs whose object is seen, had, loved: after them brata can only be the accusative. */
const TRANSITIVE = new Set('imati videti gledati voleti zvati pozvati poznavati čekati slušati pitati sresti upoznati posetiti tražiti naći razumeti čuti mrzeti viđati sretati'.split(' '));
const WITH_GENITIVE = new Set('sećati setiti bojati plašiti'.split(' '));
/** Helpers: other verbs in the sentence are the ones that act on something. */
const HELPERS = new Set(['biti', 'hteti', 'moći', 'morati', 'trebati', 'smeti']);

const WHO: Record<string, string> = { '1sg': '*ja* (I)', '2sg': '*ti* (you)', '3sg': '*on, ona* (he, she, it)', '1pl': '*mi* (we)', '2pl': '*vi* (you, polite or several)', '3pl': '*oni* (they)' };
/** Personal pronouns by dictionary form, as an object. */
const PERSON: Record<string, string> = { ja: 'me', ti: 'you', on: 'him', ona: 'her', mi: 'us', vi: 'you', oni: 'them' };
/** English has one "you". */
const sayYou = (lemma: string) => (lemma === 'vi' ? 'you (polite or several)' : lemma === 'ti' ? 'you (a friend)' : PERSON[lemma]);
const GENDER = { m: 'masculine', f: 'feminine', n: 'neuter' };
const LONG_FORMS = new Set('mene meni tebe tebi njega njemu nje njoj nju njih njima nama vama sebe sebi'.split(' '));

const SHORT_FORMS = new Set('me te ga je ju mu mi ti joj ih im se nam vam'.split(' '));

const unique = <T>(list: readonly T[]): T[] => [...new Set(list)];
/** Deca, braća: one group, never called "plural". */
const GROUPS = new Set(['deca', 'braća', 'gospoda']);
const caseName = (c: Case, prep?: string) => ({ nom: 'nominative', gen: 'genitive', dat: prep && !TRUE_DATIVE.has(prep) ? 'locative' : 'dative', acc: 'accusative', voc: 'vocative', ins: 'instrumental' })[c];

type Reason = { text: string; cards: string[] } | null;

/** One sentence and everything its words can be. */
class Sentence {
  readonly words: Token[];
  private readonly specs: Course['forms'];
  readonly course: Course;
  readonly english: string;

  constructor(course: Course, sentence: string, english: string) {
    this.course = course;
    this.specs = course.forms;
    this.words = tokensOf(sentence);
    this.english = english.toLowerCase().replace(/’/g, "'");
  }

  read(word: string): Reading[] {
    return readingsOf(this.specs, word);
  }

  isModifier = (i: number) => i < this.words.length && this.course.glossary.get(this.words[i].word)?.pos !== 'noun' && this.read(this.words[i].word).some(({ cell }) => cell.kind === 'adj' || (cell.kind === 'pron' && !!cell.gender && !cell.person));
  /** Does it stand before a noun it goes with? */
  isModifierOf = (i: number) => this.headOf(i, this.read(this.words[i].word).map((r) => r.cell).filter((c) => !!c.gender)) !== undefined;
  isNoun = (i: number) => this.read(this.words[i].word).some(({ cell }) => cell.kind === 'noun');
  slice = (from: number, to: number) => `*${this.words.slice(from, to + 1).map((t) => t.text.toLowerCase() === t.word && !/^\p{Lu}/u.test(t.text) ? t.text : from === 0 && t === this.words[0] ? t.text.toLowerCase() : t.text).join(' ')}*`;

  /** Is a verb of this kind in the sentence? */
  hasVerb(lemmas: ReadonlySet<string>): boolean {
    return this.words.some((t) => this.read(t.word).some((r) => r.cell.kind === 'verb' && lemmas.has(r.lemma)));
  }

  /** A verb that isn't just a helper, and isn't a word that could be something else. */
  get mainVerb(): boolean {
    return this.words.some((t) => {
      const r = this.read(t.word);
      return r.length > 0 && r.every((x) => x.cell.kind === 'verb') && r.some((x) => !HELPERS.has(x.lemma));
    });
  }

  /** The noun an adjective or "moj" belongs to: dobru → seriju. */
  headOf(i: number, cells: readonly Cell[]): number | undefined {
    for (let j = i + 1; j < this.words.length && j <= i + 3 && !this.words[j].cut; j++) {
      const nouns = this.read(this.words[j].word).filter((r) => r.cell.kind === 'noun' && !r.cell.unsure);
      if (nouns.some((n) => cells.some((c) => agree(c, n.cell)))) return j;
      // "Srpski svaki dan": svaki opens a new phrase.
      if ((!this.isModifier(j) && !DEGREE.has(this.words[j].word)) || this.words[j].word.startsWith('svak')) return undefined;
    }
    return undefined;
  }

  /** The preposition, number or amount that decides the case of a word. */
  governor(i: number): { kind: 'prep' | 'paucal' | 'many' | 'amount'; at: number } | undefined {
    let joined = false;
    for (let j = i - 1; j >= 0 && !this.words[j + 1].cut; j--) {
      const w = this.words[j].word;
      if (PREPOSITIONS[w]) return { kind: 'prep', at: j };
      if (PAUCAL.has(w) || (/^\d+$/.test(w) && /[234]$/.test(w) && !/1[234]$/.test(w))) return { kind: 'paucal', at: j };
      if (MANY.has(w) || (/^\d+$/.test(w) && !/(^|[^1])1$/.test(w))) return { kind: 'many', at: j };
      if (AMOUNT.has(w) && this.isNoun(i)) return { kind: 'amount', at: j };
      // "sa sirom i mesom"
      if ((w === 'i' || w === 'ili') && !joined && j > 0 && this.isNoun(j - 1)) {
        joined = true;
        j--;
        continue;
      }
      if (!this.isModifier(j) && !DEGREE.has(w)) return undefined;
    }
    return undefined;
  }

  /** Who the sentence is about, if a word says it: one noun or pronoun of that gender and number. */
  subject(gender: Cell['gender'], num: Cell['num'], except: number): number | undefined {
    const pronoun: Record<string, string> = { msg: 'on', fsg: 'ona', nsg: 'ono', mpl: 'oni', fpl: 'one' };
    const hits: number[] = [];
    for (let i = 0; i < this.words.length; i++) {
      if (i === except) continue;
      const { word } = this.words[i];
      if (word === pronoun[`${gender}${num}`]) return i;
      if (SUBJECTS.has(word)) return undefined;
      const r = this.read(word);
      const nouns = r.filter((x) => x.cell.kind === 'noun');
      if (!nouns.length || nouns.length < r.length || this.governor(i)) continue;
      if (!nouns.some((x) => x.cell.case === 'nom')) continue;
      // "Kad je završio posao": the work may be what he finished. And "da dobiješ milion" is another clause.
      const between = this.words.slice(Math.min(i, except) + 1, Math.max(i, except) + 1);
      if (between.some((t) => t.cut || /^(da|što|kad|kada|ako|jer|dok|koji|koja|koje|gde|čim)$/.test(t.word))) return undefined;
      if (i > except && this.mainVerb && nouns.some((x) => x.cell.case === 'acc')) return undefined;
      // "Nedelje" is also "of the week": only with "su" is it surely several.
      if (num === 'pl' && !this.words.some((t) => t.word === 'su' || t.word === 'nisu')) return undefined;
      // Two nouns that could both be the subject: no telling.
      hits.push(nouns.some((x) => x.cell.case === 'nom' && x.cell.gender === gender && x.cell.num === num) ? i : -1);
    }
    return hits.length === 1 && hits[0] >= 0 ? hits[0] : undefined;
  }
}

const agree = (a: Cell, b: Cell) => a.case === b.case && a.num === b.num && (!a.gender || !b.gender || a.gender === b.gender);
const sameCell = (a: Cell, b: Cell) => agree(a, b) && a.person === b.person && a.tense === b.tense && a.degree === b.degree;

/** These look like adverbs of manner but say how much, when, where, only. */
const NOT_HOW = /^(koliko|toliko|samo|malo|mnogo|prvo|jedno|puno|levo|desno|pravo|rano|dugo|skoro|jako|svako|više)$/;
const allAdjective = (got: readonly Reading[], lemma: string) => got.length > 0 && got.every((r) => r.lemma !== lemma || r.cell.kind === 'adj');

/** Why it is this form of the word and not that one. */
function formReason(s: Sentence, i: number, given: string): Reason {
  const right = s.words[i].word;
  const [wantAll, gotAll] = [s.read(right).filter((r) => !r.cell.unsure), s.read(given)];
  const shared = unique(wantAll.map((r) => r.lemma)).filter((l) => gotAll.some((r) => r.lemma === l));
  // "Pravi sebi važan": a verb with "se" takes only the short word.
  if (right === 'se' && /^seb[ei]$|^sobom$/.test(given)) return { text: 'The verb goes with the short *se*.', cards: ['reflexive', 'se-types'] };
  // "To je…", "To su…": it points at something and never changes.
  if (/^(to|ovo|ono)$/.test(right) && gotAll.some((r) => r.lemma === { to: 'taj', ovo: 'ovaj', ono: 'onaj' }[right]) && /^(je|su|nije|nisu)$/.test(s.words[i + 1]?.word ?? '') && !s.words[i + 1].cut && !s.governor(i)) return { text: `In “${right === 'ovo' ? 'this is' : 'that is'}” the word is always *${right}*, whatever follows.`, cards: ['ovo-to-ono', 'gender'] };
  // A form that doesn't exist ("knjigi"): the reason for the right one still holds, if it is one word.
  const invented = !gotAll.length;
  let lemmas = invented ? unique(wantAll.map((r) => r.lemma)) : shared;
  const pos = s.course.glossary.get(right)?.pos;
  const kindOf = { noun: 'noun', adjective: 'adj', verb: 'verb' }[pos ?? ''];
  // Italija and the adjective italijski don't meet, but "mlada" is a noun and an adjective: the course says which.
  if (lemmas.length > 1 && kindOf) lemmas = lemmas.filter((l) => wantAll.some((r) => r.lemma === l && r.cell.kind === kindOf));
  // "Volim te", not "those": you.
  if (lemmas.length === 2 && lemmas.includes('ti') && lemmas.includes('taj') && /\byou(r|rs)?\b/.test(s.english) && !s.isModifierOf(i)) lemmas = ['ti'];
  // Velik and veliki are one word with two entries.
  const twins = lemmas.length > 1 && lemmas.every((l) => l.replace(/i$/, '') === lemmas[0].replace(/i$/, ''));
  if (lemmas.length !== 1 && !twins) return null;
  // "Taksi" is a word of its own here, not a form of "taksa".
  if (pos && !twins && !PERSON[lemmas[0]] && lemmas[0] !== 'biti' && !lemmas.includes(right) && wantAll.some((r) => r.lemma === right)) return null;
  if (given === 'svoj' && lemmas[0] !== 'svoj') return null;
  // "te" (you) is no form of "taj", "oko" (around) no eye, "uže" (rope) not narrower.
  if (wantAll.some((r) => PERSON[r.lemma]) && !PERSON[lemmas[0]]) return null;
  // Idem kući: home, a word of its own.
  if (right === 'kući' && /\bhome\b/.test(s.english) && !s.governor(i)) return { text: '*Kući* means “(to) home”. It stands alone, without a preposition.', cards: [] };
  // "Vozi oprezno": how, not what kind.
  if (pos === 'adverb' && /[^n]o$|[^aeiou]no$/.test(right) && !NOT_HOW.test(right) && allAdjective(gotAll, lemmas[0]) && !gotAll.some((r) => r.cell.gender === 'n' && r.cell.num === 'sg' && r.cell.case === 'nom')) return { text: `How something is or is done: the form in *-o*, *${right}*.`, cards: ['adjectives'] };
  if (pos === 'adverb' && gotAll.length && gotAll.every((r) => r.cell.degree === 'comp') && !wantAll.some((r) => r.cell.degree)) return { text: `Nothing is compared here: plain *${right}*.`, cards: ['comparative', 'adjectives'] };
  if (pos && !/^(noun|adjective|verb|pronoun|numeral)$/.test(pos)) return null;
  let want = wantAll.filter((r) => lemmas.includes(r.lemma)).map((r) => r.cell);
  const got = gotAll.filter((r) => lemmas.includes(r.lemma)).map((r) => r.cell);
  if (kindOf) {
    const own = want.filter((c) => c.kind === kindOf || (kindOf === 'adj' && c.tense === 'pass'));
    if (!own.length) return null;
    want = own;
  }
  // "Dugu kosu": the noun behind it says long, not a debt.
  const adjectives = want.filter((c) => c.kind === 'adj');
  if (!kindOf && adjectives.length && adjectives.length < want.length && s.headOf(i, adjectives) !== undefined) want = adjectives;
  const kinds = unique(want.map((c) => c.kind));
  if (kinds.length !== 1) return null;
  // "Drugom" of a friend, or second? After "sa" with nothing behind it, the friend.
  if (!kindOf && kinds[0] !== 'adj' && lemmas[0] !== 'biti' && unique(s.read(right).map((x) => x.cell.kind)).length > 1 && !(kinds[0] === 'noun' && s.governor(i)?.at === i - 1 && (i === s.words.length - 1 || s.words[i + 1].cut))) return null;
  // "dugu kosu": long, not a debt.
  if (kinds[0] === 'noun' && s.isModifier(i) && s.headOf(i, s.read(right).map((x) => x.cell).filter((c) => c.kind === 'adj')) !== undefined) return null;
  // "moja rođaka": the word before it rules out the reading "of the cousin (a man)".
  if (kinds[0] === 'noun' && i > 0 && !s.words[i].cut && s.isModifier(i - 1)) {
    const before = s.read(s.words[i - 1].word).map((r) => r.cell);
    want = want.filter((c) => before.some((b) => (b.kind === 'adj' || b.kind === 'pron' || b.tense === 'pass') && b.gender && agree(b, c)));
    if (!want.length) return null;
  }
  if (kinds[0] === 'verb' && !want.some((c) => c.tense === 'pass')) return i > 0 && PREPOSITIONS[s.words[i - 1].word] ? null : (verbReason(s, i, given, lemmas[0], want, got) ?? otherVerbReason(s, i, given, lemmas[0], want, got));
  return nominalReason(s, i, given, lemmas[0], want, got) ?? strangeReason(s, i, given, lemmas[0], want, got);
}

// ---------- Verbs ----------

const who = (c: Cell) => `${c.person}${c.num}`;

function verbReason(s: Sentence, i: number, given: string, lemma: string, want: readonly Cell[], got: readonly Cell[]): Reason {
  const right = s.words[i].word;
  const near = (words: readonly string[]) => s.words.some((t, j) => words.includes(t.word) && Math.abs(j - i) <= 4);
  const afterDa = s.words.slice(Math.max(0, i - 4), i).some((t) => t.word === 'da') && !s.words.slice(Math.max(0, i - 4), i).some((t) => t.word === 'li');
  const gotTense = (t: Cell['tense']) => got.length > 0 && got.every((c) => c.tense === t);
  const negative = (w: string) => /^(ni(sam|si|je|smo|ste|su)|neć)/.test(w);

  if (lemma === 'biti') {
    // "Zvao sam je": her. And "sam" in "sam čuo" is there for the past.
    if (right === 'je' && s.words.some((t) => /^(sam|si|smo|ste|su|ću|ćeš|ćemo|ćete)$/.test(t.word))) return null;
    if (gotTense('past') && s.words.some((t, j) => j !== i && s.read(t.word).some((r) => r.cell.tense === 'past'))) return null;
  }
  if (lemma === 'biti' || lemma === 'hteti') {
    if (negative(right) !== negative(given) && want.some((c) => got.some((g) => sameCell(c, g)))) return { text: `${negative(right) ? `*${cap(right)}* already has the “not” in it` : `*${cap(given)}* is the “not” form`}.`, cards: lemma === 'biti' ? ['biti-full', 'negative-past'] : ['wont', 'hteti'] };
  }

  if (want.every((c) => c.tense === 'past')) {
    const gotPast = got.filter((c) => c.tense === 'past');
    if (gotPast.length) return agreement(s, i, given, want, gotPast, ['past-forms', 'past', 'bio']);
    if (!got.length) return null;
    const helper = s.words.flatMap((t, j) => (j !== i && /^(bih|bi|bismo|biste|budem|budeš|bude|budemo|budete|budu|sam|si|je|smo|ste|su|nisam|nisi|nije|nismo|niste|nisu)$/.test(t.word) ? [{ word: t.word, far: Math.abs(j - i) }] : [])).sort((a, b) => a.far - b.far)[0];
    if (!helper || helper.far > 4) return null;
    if (/^bi(h|smo|ste)?$/.test(helper.word)) return { text: `*Bih, bi, bismo, biste* go with the past form: *${right}*.`, cards: ['conditional', 'could-wanted'] };
    if (helper.word.startsWith('bud')) return { text: `*Budem, budeš, bude* go with the past form: *${right}*.`, cards: ['future-two', 'past-forms'] };
    return { text: `The past is *sam, si, je…* + the past form: *${right}*.`, cards: ['past', 'past-forms'] };
  }

  // Radiću: infinitive and ću in one word.
  if (want.every((c) => c.tense === 'inf' && c.person)) {
    if (got.length && got.every((c) => c.tense === 'inf' && !c.person)) return { text: `The infinitive and *ću* become one word when the verb comes first: *${right}*.`, cards: ['short-future', 'future'] };
    if (got.length && got.every((c) => c.tense === 'inf' && c.person)) return personReason(want, got, right, given, ['short-future', 'future']);
    return null;
  }
  if (want.every((c) => c.tense === 'inf')) {
    if (gotTense('pres') && near(['ću', 'ćeš', 'će', 'ćemo', 'ćete', 'neću', 'nećeš', 'neće', 'nećemo', 'nećete']) && !afterDa) return { text: `After *ću, ćeš, će* without *da* comes the infinitive: *${right}*.`, cards: ['future', 'food-objects'] };
    return null;
  }

  const pres = want.filter((c) => c.tense === 'pres');
  const command = want.some((c) => c.tense === 'imp');
  if (pres.length) {
    // "Radi" is also a command: only da, or he, she, it in the English, rules that out.
    const surely = !command || afterDa || /\b(he|she|does|doesn't|who|he's|she's)\b|\bit \w+s\b|\bdoes it\b/.test(s.english);
    if (!surely) return null;
    if (gotTense('inf')) return afterDa ? { text: `After *da* the verb keeps its person: *da ${right}*, not the infinitive.`, cards: ['da-present', 'hocu-da'] } : pres.length === 1 && got.every((c) => !c.person) ? { text: `*${cap(given)}* is only the dictionary form, “to…”; with ${WHO[who(pres[0])]} it is *${right}*.`, cards: ['present-groups', 'im-verbs'] } : null;
    if (got.length && got.every((c) => c.tense === 'pres' || c.tense === 'imp')) {
      // "Mogu" is I and they: the English tells which.
      let cells = pres;
      if (unique(cells.map(who)).length > 1) cells = /\b(i|i'm|i'll)\b/.test(s.english) === /\b(they|they're)\b/.test(s.english) ? [] : cells.filter((c) => who(c) === (/\b(i|i'm|i'll)\b/.test(s.english) ? '1sg' : '3pl'));
      return cells.length ? personReason(cells, got.filter((c) => c.tense === 'pres').length ? got.filter((c) => c.tense === 'pres') : got, right, given, lemma === 'biti' ? ['biti-full', 'biti-short'] : lemma === 'hteti' ? ['hteti', 'future'] : ['present-groups', 'im-verbs']) : null;
    }
    if (gotTense('past')) return { text: `*${cap(given)}* is the past form; here it is the present, *${right}*.`, cards: ['present-groups', 'im-verbs'] };
    return null;
  }

  const imp = want.filter((c) => c.tense === 'imp');
  if (imp.length && imp.length === want.length) {
    const gotImp = got.filter((c) => c.tense === 'imp');
    const cards = ['imperative', 'polite-commands', 'zovi', 'home-commands'];
    if (gotImp.length) {
      const [a, b] = [unique(imp.map(who)), unique(gotImp.map(who))];
      if (a.length !== 1 || b.length !== 1 || a[0] === b[0]) return null;
      const to = { '2sg': 'to one person you call *ti*', '2pl': 'to several people, or politely (*Vi*)', '1pl': '“let’s…”' }[a[0]];
      return to ? { text: `*${cap(right)}* is said ${to}.`, cards } : null;
    }
    if (got.length && got.every((c) => c.tense === 'pres' || (c.tense === 'inf' && !c.person)) && !afterDa) return { text: `To tell or ask somebody to do something, use the command form: *${right}*.`, cards };
  }
  return null;
}

const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
/** Names keep their capital inside a reason. */
const named = (text: string) => text.replace(/\*(\p{Ll}\p{L}*)\*/gu, (_, w: string) => `*${written(w)}*`);

function personReason(want: readonly Cell[], got: readonly Cell[], right: string, given: string, cards: string[]): Reason {
  const [a, b] = [unique(want.map(who)), unique(got.map(who))];
  if (a.length !== 1 || b.includes(a[0]) || !WHO[a[0]]) return null;
  if (got.every((c) => c.tense === 'imp') && want.every((c) => c.tense === 'pres')) return { text: `*${cap(given)}* tells somebody to do it; with ${WHO[a[0]]} it is *${right}*.`, cards };
  return { text: `${b.length === 1 && WHO[b[0]] ? `*${cap(given)}* goes with ${WHO[b[0]]}; with` : 'With'} ${WHO[a[0]]} it is *${right}*.`, cards };
}

/** Past forms and adjectives after "je": who is it about? */
function agreement(s: Sentence, i: number, given: string, want: readonly Cell[], got: readonly Cell[], cards: string[]): Reason {
  const right = s.words[i].word;
  const key = (c: Cell) => `${c.gender}${c.num}`;
  let [a, b] = [unique(want.map(key)), unique(got.map(key))];
  if (a.some((k) => b.includes(k)) && !(a.length === 1 && b.length > 1)) return null;
  // -la is a woman, or several neuter things, which is rare.
  if (a.length === 2 && a.includes('fsg') && a.includes('npl')) a = ['fsg'];
  if (b.length === 2 && b.includes('fsg') && b.includes('npl')) b = ['fsg'];
  if (a.length !== 1) return null;
  const group = s.words.find((t) => ['deca', 'braća', 'gospoda'].includes(t.word));
  if (group) return a[0] === 'fsg' && s.read(right).some((r) => r.cell.tense === 'past') ? { text: `*${cap(group.word)}* means several people, but goes with *-la* and *su*: *${group.word} su ${right}*.`, cards: ['irregular-pl', ...cards] } : null;
  if (a[0] === 'mpl' && b.every((k) => k.endsWith('sg')) && s.words.some((t) => ['ste', 'niste', 'biste', 'vi', 'jeste'].includes(t.word)))
    return { text: `With *Vi* it is always the plural, even for one person: *${right}*.`, cards: ['ti-vi', ...cards] };
  const [gender, num] = [a[0][0] as 'm' | 'f' | 'n', a[0].slice(1) as 'sg' | 'pl'];
  const subject = s.subject(gender, num, i);
  if (subject !== undefined) {
    const w = s.words[subject];
    return { text: `*${cap(w.text)}* is ${num === 'pl' ? 'plural' : GENDER[gender]}, so *${right}*.`, cards };
  }
  if (gender === 'n') return null;
  if (num === 'sg' && b.includes('mpl') && /i$/.test(given)) return { text: `*${cap(right)}* is for one, *${given}* for several.`, cards };
  if (a[0] === 'fsg' && b.includes('msg')) return { text: `*${cap(right)}* is for a woman or a feminine word, *${given}* for a man or a masculine one.`, cards };
  if (a[0] === 'msg' && b.includes('fsg')) return { text: `*${cap(right)}* is for a man or a masculine word, *${given}* for a woman or a feminine one.`, cards };
  if (num === 'pl' && b.every((k) => k.endsWith('sg'))) return { text: `*${cap(right)}* is for several, *${given}* for one.`, cards };
  if (num === 'sg' && b.every((k) => k.endsWith('pl'))) return { text: `*${cap(right)}* is for one, *${given}* for several.`, cards };
  return null;
}

/** Nothing is sure about the right form, but what the learner's form says is. */
function otherVerbReason(s: Sentence, i: number, given: string, lemma: string, want: readonly Cell[], gotAll: readonly Cell[]): Reason {
  const right = s.words[i].word;
  // "Ide" was once a past too; nobody means that.
  const got = gotAll.some((c) => c.tense === 'aor') && gotAll.some((c) => c.tense !== 'aor') ? gotAll.filter((c) => c.tense !== 'aor') : gotAll;
  if (!got.length || got.some((c) => c.unsure) || !want.every((c) => c.tense === 'pres' || c.tense === 'imp')) return null;
  // "Zvao sam je": her.
  if (right === 'je' && s.words.some((t) => /^(sam|si|smo|ste|su|ću|ćeš|ćemo|ćete)$/.test(t.word))) return null;
  if (got.length < gotAll.length) {
    const r = verbReason(s, i, given, lemma, want, got);
    if (r) return r;
  }
  const all = (t: Cell['tense']) => got.every((c) => c.tense === t);
  if (all('inf') && got.every((c) => c.person)) return { text: `*${cap(given)}* is the future, “will”; here it is *${right}*.`, cards: ['short-future', 'future', 'weather-future'] };
  if (all('fut') && !s.words.slice(0, i).some((t) => /^(da|kad|kada|ako|dok|čim|što|god)$/.test(t.word))) return { text: `*${cap(given)}* is for “if” and “when” (*ako ${given}*, *kad ${given}*); here it is *${right}*.`, cards: ['future-two'] };
  if (all('cond')) return { text: `*${cap(given)}* is “would”; here it is *${right}*.`, cards: ['conditional', 'could-wanted'] };
  if (all('pass')) return { text: `*${cap(given)}* describes what is or was done to something; for who does it, the verb is *${right}*.`, cards: ['passive-past'] };
  const persons = unique(got.map(who));
  if (all('pres') && persons.length === 1 && WHO[persons[0]] && !want.some((c) => who(c) === persons[0])) return { text: `*${cap(given)}* goes with ${WHO[persons[0]]}; here it is *${right}*.`, cards: lemma === 'biti' ? ['biti-full', 'biti-short'] : ['present-groups', 'im-verbs'] };
  return null;
}

// ---------- Nouns, adjectives, pronouns ----------

/** What a form is for, when it can be one case only. */
function useOf(got: readonly Cell[]): { text: string; cards: string[] } | null {
  const cases = unique(got.map((c) => c.case));
  if (cases.length === 1) {
    if (cases[0] === 'ins') return { text: 'the instrumental (“with”, “by”)', cards: ['instrumental'] };
    if (cases[0] === 'dat') return { text: 'the dative (“to”, “for”), used after *u* and *na* for “in” too', cards: ['dative', 'locative'] };
    if (cases[0] === 'gen') return { text: 'the genitive (“of”)', cards: ['genitive-qty'] };
    if (cases[0] === 'voc') return { text: 'the vocative, for calling somebody', cards: ['vocative'] };
  }
  // Prijateljima: to, in or with several.
  if (cases.length === 2 && cases.includes('dat') && cases.includes('ins') && got.every((c) => c.num === 'pl')) return { text: 'the plural for “to”, “in” and “with”', cards: ['plural-cases'] };
  return null;
}

/** A form that only a preposition, an amount or another verb would ask for, and there is none: "Tražim stolom". */
function strangeReason(s: Sentence, i: number, given: string, lemma: string, wantAll: readonly Cell[], got: readonly Cell[]): Reason {
  const right = s.words[i].word;
  const kind = wantAll[0].kind;
  if (!got.length || got.some((c) => c.unsure || c.kind !== kind) || s.governor(i)) return null;
  if (s.words.slice(0, i).some((t, j) => PREPOSITIONS[t.word] && s.headOf(j, s.read(s.words[j + 1].word).map((r) => r.cell)) === undefined && !s.isNoun(j + 1))) return null;
  const want = without(wantAll);
  if (kind === 'pron' && PERSON[lemma]) {
    // Ja, on, oni can only be who does it; mi and ti are "to me", "to you" as well.
    if (!/^(ja|on|ona|oni|one)$/.test(right) || !want.every((c) => c.case === 'nom') || got.some((c) => c.case === 'nom')) return null;
    return { text: `*${cap(right)}* is who the sentence is about; *${given}* is for ${got.every((c) => c.case === 'dat') ? `“to ${PERSON[lemma]}”` : got.every((c) => c.case === 'ins') ? `“with ${PERSON[lemma]}”` : `“${PERSON[lemma]}”`}.`, cards: ['pronoun-forms', 'dative-pron'] };
  }
  // What something is like: "Supa je bljutava".
  const near = s.words.slice(Math.max(0, i - 3), i + 3).some((t) => /^(sam|si|je|smo|ste|su|nisam|nisi|nije|nismo|niste|nisu)$/.test(t.word));
  // Not "dobro osvetljen": there it says how.
  if (kind === 'adj') return near && !(right.endsWith('o') && s.words[i + 1] && !s.words[i + 1].cut && s.isModifier(i + 1)) && !s.mainVerb && s.headOf(i, wantAll) === undefined && want.some((c) => c.case === 'nom') && got.every((c) => c.case !== 'nom') ? { text: `What something *is* like stays in the basic case, the nominative: *${right}*.`, cards: ['adjectives', 'umoran-umorna'] } : null;
  if (kind !== 'noun' && !/^(ko|šta|što|neko|nešto|niko|ništa|svako)$/.test(lemma)) return null;
  if (!want.every((c) => c.case === 'nom' || c.case === 'acc') || got.some((c) => want.some((w) => w.case === c.case && w.num === c.num))) return null;
  // "Kupujem hleba", "Sipaj čorbe": some bread, some soup. With an object the genitive may be meant.
  if (s.mainVerb && got.some((c) => c.case === 'gen') && want.some((c) => c.case === 'acc')) return null;
  const use = useOf(got);
  if (use) return { text: `*${cap(given)}* is ${use.text}. Nothing here asks for it: *${right}*.`, cards: [...use.cards, 'case-table'] };
  // Jakne: several, or "of a jacket".
  if (kind === 'noun' && !GROUPS.has(lemma) && want.every((c) => c.num === 'sg') && without(got).every((c) => c.num === 'pl' || c.case === 'gen') && got.some((c) => c.num === 'pl')) return { text: `*${cap(given)}* is the plural, or the genitive (“of”). Here it is one and no “of”: *${right}*.`, cards: ['plural', 'genitive-qty', 'case-table'] };
  return null;
}

function nominalReason(s: Sentence, i: number, given: string, lemma: string, wantAll: readonly Cell[], gotAll: readonly Cell[]): Reason {
  const right = s.words[i].word;
  const kind = wantAll[0].kind;
  const personal = !!PERSON[lemma] && kind === 'pron';

  const g = personal && SHORT_FORMS.has(right) ? undefined : s.governor(i); // "s jedne strane je"
  // "Iz Italija" is the dictionary form left as it is, not a genitive plural.
  const plain = given === lemma && kind === 'noun' && g?.kind !== 'amount' && g?.kind !== 'many' ? gotAll.filter((c) => !(c.case === 'gen' && c.num === 'pl')) : gotAll;
  const got = plain.length ? plain : gotAll;
  // Bigger, biggest.
  const degrees = [unique(wantAll.map((c) => c.degree)), unique(got.map((c) => c.degree))];
  if (kind === 'adj' && got.length && degrees[0].length === 1 && degrees[1].length === 1 && degrees[0][0] !== degrees[1][0]) {
    if (degrees[0][0] === 'comp') return { text: `*${cap(right)}* compares: “more” or “-er”${degrees[1][0] ? '; *naj-* would make it “the most”' : ''}.`, cards: ['comparative', 'than'] };
    if (degrees[0][0] === 'sup') return { text: `“The most” takes *naj-* before the comparative: *${right}*.`, cards: ['superlative', 'comparative'] };
    return { text: `Nothing is compared here: plain *${right}*.`, cards: ['comparative', 'adjectives'] };
  }

  if (!personal && (kind === 'adj' || kind === 'pron' || kind === 'num' || wantAll.some((c) => c.tense === 'pass'))) {
    const r = modifierReason(s, i, given, wantAll, got);
    if (r !== undefined) return r;
  }

  // "U pravu si" is no adjective with a preposition; "na engleskom" is.
  if (kind === 'adj' && g?.kind === 'prep' && s.headOf(i, wantAll) === undefined && !/sk(i|om|og)$/.test(right)) return null;
  if (g?.kind === 'prep') {
    const r = prepositionReason(s, i, g.at, given, lemma, wantAll, got);
    if (r !== undefined) return r;
  }
  if (kind === 'noun' && g && g.kind !== 'prep' && g.at >= i - 2) {
    const n = s.words[g.at];
    const phrase = s.slice(g.at, i);
    if (g.kind === 'paucal' && wantAll.some((c) => c.case === 'gen' && c.num === 'sg') && !got.some((c) => c.case === 'gen' && c.num === 'sg')) return { text: `After 2, 3 and 4 the noun looks like the genitive singular: ${phrase}.`, cards: ['numbers-nouns', 'sati', 'dinara', 'godina'] };
    if (g.kind === 'many' && wantAll.some((c) => c.case === 'gen' && c.num === 'pl') && !got.some((c) => c.case === 'gen' && c.num === 'pl' && !c.unsure)) return { text: `From 5 up the noun is in the genitive plural: ${phrase}.`, cards: ['numbers-nouns', 'gen-plural', 'sati', 'dinara', 'godina'] };
    const gen = wantAll.filter((c) => c.case === 'gen');
    if (g.kind === 'amount' && gen.length && got.length && !got.some((c) => c.case === 'gen')) return { text: `After an amount (*${n.word}*) comes the genitive: ${phrase}.`, cards: ['genitive-qty', 'gen-plural', 'more-less'] };
    return null;
  }

  // "Nema hleba": there isn't any.
  if (/\bthere(?:'s| is| are| isn't| aren't| was| were)?\b|^no\b/.test(s.english) && wantAll.some((c) => c.case === 'gen') && got.length && !got.some((c) => c.case === 'gen')) {
    const from = s.words.slice(Math.max(0, i - 3), i).findIndex((t) => t.word === 'nema');
    if (from >= 0) return { text: `After *nema* (there isn’t) comes the genitive: *${right}*.`, cards: ['nema-gen'] };
  }
  if (g) return null;
  // "Na kom si spratu?": the preposition is there, only further away.
  if (s.words.slice(0, i).some((t, j) => PREPOSITIONS[t.word] && (s.isModifier(j + 1) || /^(kom|čemu|čijem)$/.test(s.words[j + 1].word)) && s.headOf(j + 1, s.read(s.words[j + 1].word).map((r) => r.cell)) === undefined)) return null;

  // Nothing before it decides the case: only a form that can be one case is explained.
  const want = without(wantAll);
  const cases = unique(want.map((c) => c.case));
  if (personal) return personalReason(s, right, given, lemma, cases, got);
  // Ove nedelje, prošle godine: when.
  const time = s.words[i - 1];
  if (TIMES.has(lemma) && time && !s.words[i].cut && /^(ov|prošl|sledeć|iduć)/.test(time.word) && want.some((c) => c.case === 'gen' && c.num === 'sg') && /\b(this|last|next)\b/.test(s.english) && got.length && !got.some((c) => c.case === 'gen' && c.num === 'sg'))
    return { text: `“This week”, “last year”: the genitive, without a preposition: ${s.slice(i - 1, i)}.`, cards: ['week-words', 'genitive-qty'] };
  // Stan moje sestre: the English says whose.
  const owned = i === 0 ? -1 : s.isNoun(i - 1) ? i - 1 : i > 1 && s.isModifier(i - 1) && s.isNoun(i - 2) ? i - 2 : -1;
  const owner = /^[a-z]+/.exec(s.course.glossary.get(lemma)?.en.toLowerCase() ?? '')?.[0];
  if (kind === 'noun' && owned >= 0 && !s.words[i].cut && owner && new RegExp(`\\b${owner}'s\\b`).test(s.english) && want.some((c) => c.case === 'gen' && c.num === 'sg') && got.length && !got.some((c) => c.case === 'gen')) return { text: `“Of” is the genitive, with no preposition: ${s.slice(owned, i)}.`, cards: ['gen-owner', 'genitive-qty'] };
  const living = cases.length === 2 && cases.includes('gen') && cases.includes('acc') && want.every((c) => c.num === 'sg') && s.hasVerb(TRANSITIVE) && !s.words.some((t) => /^(ne|nem\p{L}+|nije|nisam|nisi|nisu|nismo|niste)$/u.test(t.word));
  if (cases.length !== 1 && !living) return severalReason(s, right, given, want, got) ?? numberReason(want, got, right, given);
  const c = living ? 'acc' : cases[0]!;
  if (!got.length ? false : got.some((x) => x.case === c && want.some((w) => w.num === x.num))) return null;
  if (got.some((x) => x.case === c)) return numberReason(want, got, right, given);
  if (kind !== 'noun') return null;

  const clock = TIMES.has(lemma);
  const before = s.words[i - 1];
  switch (c) {
    case 'acc': {
      if (clock && !s.hasVerb(new Set(['voleti', 'mrzeti', 'obožavati']))) return before && /^(svak|cel|prošl|sledeć|jedn|idući)/.test(before.word) ? { text: `When or how long, without a preposition, is in the accusative: ${s.slice(i - 1, i)}.`, cards: ['how-often', 'habits', 'days', 'week-words'] } : null;
      if (living) return { text: `Men and animals change as objects: *${right}* (accusative).`, cards: ['acc-people'] };
      return s.mainVerb || s.hasVerb(new Set(['hteti', 'imati'])) ? { text: `*${cap(right)}* is the object here, what the verb acts on: accusative.`, cards: want.every((w) => w.num === 'pl') ? ['plural', 'case-table'] : ['object-a-u', 'food-objects', 'acc-people'] } : null;
    }
    case 'dat':
      return s.hasVerb(new Set(['sviđati', 'svideti'])) ? { text: `With *sviđa se* the person who likes it is in the dative: *${right}*.`, cards: ['svideti', 'why-svida', 'dative', 'svida-mi-se'] } : { text: `To or for whom: the dative, *${right}*.`, cards: ['dative', 'dative-verbs'] };
    case 'ins': {
      if (s.hasVerb(new Set(['baviti']))) return { text: `*Baviti se* takes the instrumental, without a preposition: *${right}*.`, cards: ['baviti-se', 'instrumental'] };
      return !clock && /\b(by|with)\b/.test(s.english) ? { text: `By or with what, without *sa*: the instrumental, *${right}*.`, cards: ['by-means', 'transport', 'instrumental'] } : null;
    }
    case 'gen': {
      if (s.hasVerb(WITH_GENITIVE)) return { text: `*Sećati se* and *bojati se* take the genitive: *${right}*.`, cards: ['se-types', 'secam-se', 'genitive-qty'] };
      const owner = before && !s.words[i].cut && (s.isNoun(i - 1) || (i > 1 && s.isModifier(i - 1) && s.isNoun(i - 2)));
      return owner && /'s\b|s'|\bof\b/.test(s.english) ? { text: `“Of” is the genitive, with no preposition: ${s.slice(s.isNoun(i - 1) ? i - 1 : i - 2, i)}.`, cards: ['gen-owner', 'genitive-qty'] } : null;
    }
    case 'nom':
      return s.words.some((t) => t.word !== 'molim' && s.read(t.word).some((x) => x.cell.kind === 'verb')) && got.every((x) => x.case !== 'nom' && x.case !== 'voc') ? { text: `Nothing changes *${right}* here: it is the subject, or what somebody or something is.`, cards: ['case-table'] } : null;
    default:
      return null;
  }
}

/** Without a word that asks for them, these readings are too rare to count. */
function without(cells: readonly Cell[]): Cell[] {
  const rest = cells.filter((c) => c.case !== 'voc' && !(c.case === 'gen' && c.num === 'pl'));
  return rest.length ? rest : [...cells];
}

/** Knjige is "of a book" too: the English has to say "books". */
function severalReason(s: Sentence, right: string, given: string, want: readonly Cell[], got: readonly Cell[]): Reason {
  if (!want.some((c) => c.num === 'pl' && (c.case === 'nom' || c.case === 'acc')) || !got.length || !got.every((c) => c.num === 'sg' || (c.case === 'gen' && c.num === 'pl'))) return null;
  const meaning = s.course.glossary.get(right)?.en.toLowerCase().match(/^[a-z]+/)?.[0] ?? '';
  if (!/[^s]s$/.test(meaning) || !new RegExp(`\\b${meaning}\\b`).test(s.english) || /\b(of|no|without|any)\b/.test(s.english)) return null;
  return { text: `*${cap(right)}* is several, *${given}* only one.`, cards: ['plural', 'plural-nom'] };
}

function numberReason(want: readonly Cell[], got: readonly Cell[], right: string, given: string): Reason {
  const [a, b] = [unique(want.map((c) => c.num)), unique(without(got).map((c) => c.num))];
  if (!got.length || a.length !== 1 || b.length !== 1 || a[0] === b[0]) return null;
  if (!want.some((w) => got.some((x) => x.case === w.case))) return null;
  return a[0] === 'pl' ? { text: `*${cap(right)}* is several, *${given}* only one.`, cards: ['plural', 'plural-nom'] } : { text: `*${cap(right)}* is one, *${given}* several.`, cards: ['plural', 'plural-nom'] };
}

/** An adjective, "moj", "taj": it follows its noun. Undefined: its noun doesn't decide. */
function modifierReason(s: Sentence, i: number, given: string, want: readonly Cell[], got: readonly Cell[]): Reason | undefined {
  const right = s.words[i].word;
  const at = s.headOf(i, want);
  if (at !== undefined) {
    const nouns = s.read(s.words[at].word).filter((r) => r.cell.kind === 'noun' && !r.cell.unsure).map((r) => r.cell);
    let fits = nouns.filter((n) => want.some((c) => agree(c, n)));
    const g = s.governor(i);
    if (g?.kind === 'prep') {
      const asked = PREPOSITIONS[s.words[g.at].word];
      const narrowed = fits.filter((n) => asked.includes(n.case!));
      if (narrowed.length) fits = narrowed;
    } else if (!g) fits = without(fits);
    // vidim dobrog druga: a living man's accusative isn't his nominative.
    const alive = fits.some((n) => n.case === 'acc' && n.num === 'sg' && n.gender === 'm') && !nouns.some((n) => n.case === 'nom' && n.num === 'sg');
    const ok = got.some((c) => fits.some((n) => agree(c, n) && !(n.case === 'acc' && n.gender === 'm' && n.num === 'sg' && !!c.living !== alive)));
    if (ok || !fits.length) return undefined;
    const [genders, nums, cases] = [unique(fits.map((n) => n.gender!)), unique(fits.map((n) => n.num!)), unique(fits.map((n) => n.case!))];
    const prep = g?.kind === 'prep' ? s.words[g.at].word : undefined;
    const facts = [genders.length === 1 ? GENDER[genders[0]] : '', nums.length === 1 && nums[0] === 'pl' ? 'plural' : '', cases.length === 1 ? caseName(cases[0], prep) : ''].filter(Boolean).join(', ');
    const cards = cases.length === 1 && cases[0] === 'nom' ? ['adjectives', 'moj-moja', 'gender', 'veliki-mali'] : cases.length === 1 && cases[0] === 'acc' ? ['adjectives-object', 'case-table', 'adjectives'] : nums[0] === 'pl' && nums.length === 1 ? ['plural-adj', 'plural-adj-cases', 'adjectives'] : ['case-table', 'adjectives-object', 'adjectives'];
    return { text: `It has to match *${s.words[at].text}*${facts ? ` (${facts})` : ''}: ${s.slice(i, at)}.`, cards };
  }
  // "To je…" stays "to" whatever follows.
  if (s.read(right).some((r) => /^(ovaj|taj|onaj)$/.test(r.lemma))) return undefined;
  // After "je": umoran, umorna, umorni.
  if (s.governor(i)) return undefined;
  const nom = want.filter((c) => c.case === 'nom');
  if (!nom.length || !s.words.some((t) => s.read(t.word).some((r) => r.lemma === 'biti'))) return undefined;
  const gotNom = got.filter((c) => c.case === 'nom');
  if (!gotNom.length) return undefined;
  return agreement(s, i, given, nom, gotNom, ['umoran-umorna', 'adjectives']);
}

function prepositionReason(s: Sentence, i: number, at: number, given: string, lemma: string, wantAll: readonly Cell[], got: readonly Cell[]): Reason | undefined {
  const [right, prep] = [s.words[i].word, s.words[at].word];
  const asked = PREPOSITIONS[prep];
  const want = wantAll.filter((c) => asked.includes(c.case!));
  const cases = unique(want.map((c) => c.case!));
  if (cases.length !== 1) return undefined;
  const c = cases[0];
  const nums = unique(want.map((x) => x.num));
  const phrase = s.slice(at, i);
  const pronoun = !!PERSON[lemma] || lemma === 'sebe';
  if (got.some((x) => x.case === c && nums.includes(x.num))) return pronoun && LONG_FORMS.has(right) && !LONG_FORMS.has(given) ? { text: `After a preposition only the long form works: ${phrase}.`, cards: ['long-forms', 'long-short'] } : null;
  if (got.some((x) => x.case === c)) return nums.length === 1 ? numberReason(want, got, right, given) : null;
  const name = `${caseName(c, prep)}${nums.length === 1 && nums[0] === 'pl' && !pronoun && !GROUPS.has(lemma) ? ' plural' : ''}`;
  const cards = prepositionCards(s, prep, c, lemma, pronoun, nums.length === 1 && nums[0] === 'pl');
  // Where, or where to: the learner has the other one.
  if (prep === 'u' || prep === 'na') {
    if (c === 'acc') {
      if (TIMES.has(lemma)) return { text: `For days and times *${prep}* takes the accusative: ${phrase}.`, cards: ['days', ...cards] };
      if (s.hasVerb(GOING)) return { text: `Where to: *${prep}* with the accusative, ${phrase}.`, cards };
    } else if (MONTHS.has(lemma)) return { text: `“In” a month is *u* with the locative: ${phrase}.`, cards: ['months', ...cards] };
    else if (wantAll[0].kind === 'noun' && /\b(in|at|on|inside)\b/.test(s.english) && !TIMES.has(lemma)) return { text: `Where something is or happens: *${prep}* with the locative, ${phrase}.`, cards };
  }
  if (prep === 'sa' || prep === 's') return { text: c === 'ins' ? `*${cap(prep)}* (with) takes the instrumental: ${phrase}.` : `*${cap(prep)}* meaning “from” or “off” takes the genitive: ${phrase}.`, cards };
  return { text: `${asked.length > 1 ? 'Here' : 'After'} *${prep}* ${asked.length > 1 ? 'takes' : 'comes'} the ${name}: ${phrase}.`, cards };
}

function prepositionCards(s: Sentence, prep: string, c: Case, lemma: string, pronoun: boolean, plural: boolean): string[] {
  const rest = ['prepositions-cases', 'case-table'];
  if (pronoun) return c === 'ins' ? ['with-me', 'sa-mnom', 'pronoun-forms'] : ['long-forms', 'pronoun-forms', ...rest];
  if (plural && c !== 'acc' && c !== 'gen') return ['plural-cases', ...rest, 'instrumental'];
  if (plural && c === 'gen') return ['gen-plural', 'gen-preps', ...rest];
  if (POSITION.has(prep)) return [...(WHERE.has(prep) && c === 'gen' ? ['pored'] : []), 'position', ...(c === 'gen' ? ['gen-preps'] : ['instrumental']), ...rest];
  if (c === 'gen') return prep === 'iz' ? ['gen-preps', 'iz', ...rest] : prep === 'zbog' ? ['why-zbog', 'zbog', 'gen-preps', ...rest] : prep === 'pored' ? ['pored', 'gen-preps', ...rest] : ['gen-preps', ...rest];
  if (c === 'dat') return TRUE_DATIVE.has(prep) ? [...rest, 'dative'] : prep === 'u' || prep === 'na' ? ['locative', 'u-places', 'na-poslu'] : [...rest, 'locative'];
  if (c === 'ins') return prep === 'za' ? ['position', 'instrumental', ...rest] : ['instrumental', ...rest];
  if ((prep === 'u' || prep === 'na') && s.hasVerb(GOING)) return ['direction', 'u-na-direction', ...rest];
  return rest.concat(TIMES.has(lemma) ? ['days'] : []);
}

/** Mi or me, joj or mu. */
function personalReason(s: Sentence, right: string, given: string, lemma: string, cases: readonly (Case | undefined)[], got: readonly Cell[]): Reason {
  // "Je" is nearly always "is".
  if (right === 'je' && !(/\bher\b\s*(?:[.,!?]|$)/.test(s.english) && s.words.some((t) => /^(sam|si|smo|ste|su|ću|ćeš|ćemo|ćete)$/.test(t.word) || s.read(t.word).some((r) => r.cell.tense === 'pres' && !HELPERS.has(r.lemma))))) return null;
  const c = cases.length === 1 ? cases[0] : cases.length === 2 && cases.includes('gen') && cases.includes('acc') && !s.words.some((t) => t.word === 'nema') && !s.hasVerb(WITH_GENITIVE) ? 'acc' : undefined;
  if (!c) return null;
  const mine = unique(got.map((x) => x.case));
  if (mine.includes(c)) {
    // Me and mene, mi and meni: the same, short and long.
    if (LONG_FORMS.has(right) === LONG_FORMS.has(given)) return null;
    return LONG_FORMS.has(right) ? { text: `The long form, *${right}*, is for stress or standing alone; *${given}* leans on other words.`, cards: ['long-forms', 'long-short'] } : { text: `Without stress it is the short form: *${right}*.`, cards: ['long-short', 'long-forms'] };
  }
  // Vratiću ti ga: "it" in English.
  const obj = /^on[ao]?$/.test(lemma) && !/\b(him|her|he|she)\b/.test(s.english) && /\bit\b/.test(s.english) ? 'it' : PERSON[lemma];
  if (c === 'dat') return { text: `*${cap(right)}* is “to ${obj}” or “for ${obj}” (dative)${mine.includes('acc') ? `; *${given}* is plain “${obj}”` : ''}.`, cards: ['dative-pron', 'why-svida', 'treba', 'svida-mi-se'] };
  if (c === 'acc') return { text: `*${cap(right)}* is the object form of *${lemma}*, “${obj}”${mine.includes('dat') ? `; *${given}* is “to ${obj}”` : ''}.`, cards: ['acc-pron', 'volim-te'] };
  return null;
}

// ---------- Other mistakes ----------

const OWNER = /^(moj|tvoj|naš|vaš|njegov|njen|njihov)/;

/** Two different words: what each means, or how they are related. */
function wordReason(s: Sentence, i: number, given: string): Reason {
  const right = s.words[i].word;
  if (PREPOSITIONS[right] && PREPOSITIONS[given]) {
    const pair = [right, given].sort().join(' ');
    const next = s.words[i + 1];
    if (pair === 'na u' && next && !next.cut) return { text: `Some places and events go with *na*, others with *u*. Here: ${s.slice(i, s.headOf(i, s.read(next.word).map((r) => r.cell)) ?? i + 1)}.`, cards: ['u-or-na', 'na-poslu'] };
    return null;
  }
  // Mu, joj, im: whom?
  const person = (w: string) => {
    const r = s.read(w).filter((x) => x.cell.kind === 'pron' && PERSON[x.lemma]);
    return r.length === s.read(w).length && unique(r.map((x) => x.lemma)).length === 1 ? { lemma: r[0]?.lemma, cases: unique(r.map((x) => x.cell.case)) } : undefined;
  };
  const [p, q] = [person(right), person(given)];
  if (p?.lemma && q?.lemma && p.lemma !== q.lemma && p.cases.length === 1 && q.cases.length === 1 && p.cases[0] === q.cases[0] && p.cases[0] === 'dat') return { text: `*${cap(right)}* is “to ${sayYou(p.lemma)}”, *${given}* “to ${sayYou(q.lemma)}”.`, cards: ['dative-pron', 'long-short'] };

  const { at } = wordIndex(s.course);
  const [a, b] = [at.get(right), at.get(given)];
  if (!a || !b || a.chunk || b.chunk) return null;
  // Kupio and kupovao.
  const aspect = (w: string) => {
    const lemmas = unique(s.read(w).filter((r) => r.cell.kind === 'verb').map((r) => r.lemma));
    const spec = lemmas.length === 1 ? s.course.forms[lemmas[0]] : undefined;
    return !spec ? undefined : / pf( |$)/.test(spec) ? 'pf' : / ipf( |$)/.test(spec) ? 'ipf' : undefined;
  };
  const [x, y] = [aspect(right), aspect(given)];
  // Without "(man)" and other remarks: kupio and svirao have only those in common.
  const plain = (w: Word) => w.meaning.replace(/\s*\([^()]*\)/g, '').trim();
  const core = stems(plain(b));
  const alike = [...stems(plain(a))].some((m) => core.has(m));
  if (x && y && x !== y && alike) {
    const cards = ['aspect', 'pairs', 'aspect-first'];
    return x === 'pf' ? { text: `*${cap(right)}* is done once and finished (perfective); *${given}* goes on or repeats (imperfective).`, cards } : { text: `*${cap(right)}* goes on or repeats (imperfective); *${given}* is done once and finished (perfective).`, cards };
  }
  const taught = (w: Word) => OWNER.test(w.key) || (!LOOSE_SR.has(w.key) && /^(noun|verb|adjective|adverb)$/.test(w.pos) && !s.read(w.key).some((r) => r.lemma === 'biti' || r.lemma === 'hteti'));
  const [m, n] = [plain(a), plain(b)];
  if (!taught(a) || !taught(b) || !m || !n || m.length > 34 || n.length > 34 || a.bare.some((v) => b.bare.includes(v)) || alike) return null;
  return { text: `*${cap(right)}* means “${m}”; *${given}* means “${n}”.`, cards: OWNER.test(right) && OWNER.test(given) ? ['possessives'] : [] };
}

/** One word left out. */
function missingReason(s: Sentence, i: number): Reason {
  const { word } = s.words[i];
  const next = s.words[i + 1]?.word ?? '';
  const verbs = s.words.flatMap((t) => s.read(t.word).filter((r) => r.cell.kind === 'verb'));
  if (word === 'se') return { text: 'The little word *se* is missing: this verb needs it here.', cards: verbs.some((r) => r.lemma === 'zvati') ? ['zvati-se', 'reflexive'] : ['reflexive', 'se-types'] };
  if (word === 'da' && s.read(s.words[i - 1]?.word ?? '').some((r) => r.cell.kind === 'verb') && s.read(next).some((r) => r.cell.tense === 'pres')) return { text: `*Da* links the two verbs: *da ${next}*.`, cards: ['da-present', 'hocu-da'] };
  if (/^(sam|si|je|smo|ste|su)$/.test(word) && verbs.some((r) => r.cell.tense === 'past')) return { text: `The past needs its little verb: *${word}*.`, cards: ['past', 'past-order'] };
  if (/^(sam|si|je|smo|ste|su)$/.test(word)) return { text: `The verb is missing: *${word}*, a form of “to be”.`, cards: ['biti-full', 'biti-short'] };
  if (/^(ću|ćeš|će|ćemo|ćete)$/.test(word)) return { text: `*${cap(word)}* makes it the future.`, cards: ['future', 'who-will'] };
  if (word === 'li') return { text: 'It is a question: *li* is missing.', cards: ['da-li', 'li-questions'] };
  if (PREPOSITIONS[word] && next && !s.words[i + 1].cut) return { text: `A preposition is missing: ${s.slice(i, i + 1)}.`, cards: [] };
  return { text: `*${s.words[i].text}* is missing.`, cards: [] };
}

/** What can stand at the end of a word: anything else is a typing slip. */
const ENDING = /^(|[aeiou]|om|em|im|ama|ima|og|oga|eg|ega|oj|ih|[oe]v[aei]|s|m|mo|te|ju|l[aeio]|[aei]o|ti|na|ni|no|ca|ci|cu)$/;

// ---------- The whole answer ----------

/** Later than every unit: any card may be shown. */
const ALL = 'z';

export function explain(course: Course, ex: Exercise, answer: string, unit: string = ALL, missed: readonly string[] = [], only?: readonly string[]): Explanation | null {
  switch (ex.type) {
    case 'match': {
      const wrong = new Set(missed.map(glossKey));
      const pairs = ex.pairs.filter(([sr]) => wrong.has(glossKey(sr))).slice(0, 3);
      return pairs.length ? { shown: [], notes: pairs.map(([sr, en]) => ({ text: `*${sr}* = ${en}` })) } : null;
    }
    case 'tiles':
    case 'type':
      return ex.direction === 'to-sr' ? inSerbian(course, answer, only ?? candidates(course, ex.accepted, ex.prompt), ex.prompt, unit, ex.grammar) : inEnglish(course, answer, ex.accepted, ex.prompt, unit);
    case 'dialogue':
      return ex.buildWith ? inSerbian(course, answer, candidates(course, [ex.correct, ...(ex.alsoCorrect ?? [])].map((i) => ex.options[i]), ''), '', unit, ex.grammar) : null;
    case 'listen':
      return inSerbian(course, answer, [ex.text], ex.translation, unit, ex.grammar);
    case 'fill': {
      const at = ex.text.indexOf('___');
      const before = wordsAt(ex.text.slice(0, at)).length;
      return inSerbian(course, answer, ex.accepted, ex.translation, unit, ex.grammar, { text: ex.text, before });
    }
    case 'aspect': {
      // Why is written in the exercise itself.
      const [before, after] = ex.text.split('___');
      return { shown: [{ text: before, off: false }, { text: ex.options[ex.correct], off: true }, { text: after, off: false }].filter((p) => p.text), notes: cardOnly(ex.grammar) };
    }
    case 'choice':
      return ex.grammar ? { shown: [], notes: cardOnly(ex.grammar) } : null;
    default:
      return null;
  }
}

const cardOnly = (card?: string): MistakeNote[] => (card ? [{ text: '', card }] : []);

/** Every right sentence the answer may have been meant as. */
function candidates(course: Course, accepted: readonly string[], prompt: string): string[] {
  const { known, more } = rightSentences(course, accepted, prompt);
  const said = (list: string[]) => list.flatMap((k) => sayings(k, prompt, serbianContext(course)));
  const own = unique([...known, ...said(known)]);
  const all = unique([...own, ...more, ...said(more)]);
  joined.set(all, new Set(all.slice(own.length)));
  return all;
}

/** "Moram ići" beside the course's "Moram da idem": compared with only when it is clearly what was meant. */
const joined = new WeakMap<readonly string[], Set<string>>();

function inSerbian(course: Course, answer: string, models: readonly string[], english: string, unit: string, grammar?: string, gap?: { text: string; before: number }): Explanation | null {
  const given = tokensOf(answer);
  if (!given.length || !models.length) return null;
  const read = (w: string) => readingsOf(course.forms, w);
  const akin = (g: string, w: string): number => {
    const lemmas = new Set(read(w).map((r) => r.lemma));
    if (read(g).some((r) => lemmas.has(r.lemma))) return 10;
    const [a, b] = [fold(g), fold(w)];
    if (slip(a, b)) return 6;
    if (startsAlike(a, b) >= Math.max(3, Math.min(a.length, b.length) - 2)) return 5;
    return PREPOSITIONS[g] && PREPOSITIONS[w] ? 4 : 0;
  };
  // The closest right answer: "Bila sam umorna" is judged as a woman's sentence.
  let best: { model: string; want: Token[]; diff: Difference; cost: number } | undefined;
  models.forEach((model, n) => {
    const want = tokensOf(model);
    const diff = difference(given, want, akin);
    const cost = diff.missing.length * 2 + diff.pairs.length * 1.5 + diff.extra.length + n * 0.01 + (joined.get(models)?.has(model) ? 0.8 : 0);
    if (!best || cost < best.cost) best = { model, want, diff, cost };
  });
  const { model, want, diff } = best!;
  const whole = gap ? fillGap(gap.text, model) : model;
  const s = new Sentence(course, whole, english);
  const shift = gap?.before ?? 0;
  const off = new Set([...diff.pairs.map(([j]) => j), ...diff.missing].map((j) => j + shift));
  const shown: Explanation['shown'] = [];
  let end = 0;
  s.words.forEach((t, i) => {
    if (!off.has(i)) return;
    if (t.at > end) shown.push({ text: whole.slice(end, t.at), off: false });
    shown.push({ text: t.text, off: true });
    end = t.at + t.text.length;
  });
  if (end < whole.length) shown.push({ text: whole.slice(end), off: false });

  // The exercise's own card: for a gap, or a word in the wrong form.
  let form = !!gap;
  const card = (cards: readonly string[]) => cards.find((id) => (course.grammar.get(id)?.unit.id ?? '~') <= unit);
  const notes: MistakeNote[] = [];
  const wrong = diff.pairs.length + diff.missing.length;
  if (wrong && wrong <= MOST_WRONG && wrong <= Math.max(2, want.length - 1)) {
    for (const [j, i] of diff.pairs) {
      const [g, i2] = [given[i], j + shift];
      const w = s.words[i2];
      const related = read(w.word).some((r) => read(g.word).some((x) => x.lemma === r.lemma));
      const known = read(g.word).length > 0 || course.glossary.has(g.word);
      const [a, b] = [fold(g.word), fold(w.word)];
      const alike = startsAlike(a, b);
      // Wrong in the ending, or in the middle of the word?
      const ending = alike >= 2 && ENDING.test(a.slice(alike)) && ENDING.test(b.slice(alike));
      let reason: Reason = null;
      form ||= related;
      if (related) reason = formReason(s, i2, g.word);
      else if (!known && slip(a, b) && !ending) reason = { text: 'Only the spelling: one letter is off.', cards: [] };
      else if (!known && ending) reason = formReason(s, i2, g.word);
      else if (known) reason = wordReason(s, i2, g.word);
      notes.push({ wrong: g.text, right: w.text, text: named(reason?.text ?? ''), card: reason ? card(reason.cards) : undefined });
    }
    if (!diff.pairs.length && diff.missing.length === 1) {
      const reason = missingReason(s, diff.missing[0] + shift);
      if (reason) notes.push({ text: reason.text, card: card(reason.cards) });
    }
  }
  if (!wrong && diff.extra.length === 1 && !gap) notes.push({ text: `There is no *${given[diff.extra[0]].text}* in this sentence.` });
  // The card the exercise was written for, when nothing better was found.
  const kept = notes.filter((n) => n.text).slice(0, MOST_NOTES);
  const pair = notes.filter((n) => !n.text && n.wrong).slice(0, Math.max(0, MOST_NOTES - kept.length));
  const out = notes.filter((n) => kept.includes(n) || pair.includes(n));
  if (grammar && form && course.grammar.has(grammar) && off.size && !out.some((n) => n.card)) {
    if (out.length) out[0] = { ...out[0], card: grammar };
    else out.push({ text: '', card: grammar });
  }
  return { shown, notes: out };
}

// ---------- Into English ----------

const ENGLISH_WORD = /[a-z\d]+(?:['’][a-z]+)*/gi;
const PRONOUN: Record<string, string> = { i: '1sg', you: 'you', he: '3sg', she: '3sg', it: '3sg', we: '1pl', they: '3pl' };

function inEnglish(course: Course, answer: string, models: readonly string[], prompt: string, unit: string): Explanation | null {
  const key = (w: string) => [...stems(w)][0] ?? w.toLowerCase().replace(/’/g, "'");
  const cut = (text: string) => [...text.matchAll(ENGLISH_WORD)].map((m) => ({ text: m[0], at: m.index, key: key(m[0]) }));
  const given = cut(answer);
  if (!given.length || !models.length) return null;
  let best: { model: string; want: ReturnType<typeof cut>; left: number[]; cost: number } | undefined;
  models.forEach((model, n) => {
    const want = cut(model);
    const pool = given.map((g) => g.key);
    const left = want.flatMap((w, i) => {
      const at = pool.indexOf(w.key);
      if (at >= 0) pool.splice(at, 1);
      return at >= 0 ? [] : [i];
    });
    const cost = left.length * 2 + pool.length + n * 0.01;
    if (!best || cost < best.cost) best = { model, want, left, cost };
  });
  const { model, want, left } = best!;
  const shown: Explanation['shown'] = [];
  let end = 0;
  for (const i of left) {
    if (want[i].at > end) shown.push({ text: model.slice(end, want[i].at), off: false });
    shown.push({ text: want[i].text, off: true });
    end = want[i].at + want[i].text.length;
  }
  if (end < model.length) shown.push({ text: model.slice(end), off: false });

  const notes: MistakeNote[] = [];
  const index = wordIndex(course);
  const serbian = tokensOf(prompt);
  if (left.length && left.length <= MOST_WRONG) {
    // The Serbian word behind each English one that is missing.
    for (const t of serbian) {
      const w = index.at.get(t.word);
      const meaning = w?.meaning.replace(/\s*\([^()]*(object|after|dative|genitive|location|locative|instrumental|plural|\bto\b|\bof\b)[^()]*\)/g, '').trim() ?? '';
      if (!w || !meaning || w.chunk || LOOSE_SR.has(t.word) || PREPOSITIONS[t.word] || !/^(noun|verb|adjective|adverb)$/.test(w.pos)) continue;
      const missing = left.some((i) => stems(want[i].text).size > 0 && w.stems.has(want[i].key));
      if (missing && !given.some((g) => w.stems.has(g.key)) && meaning.length <= 40) notes.push({ text: `*${cap(t.text)}* means “${meaning}”.` });
    }
    // "We work" for "Radim": the ending says who.
    const said = (list: { key: string; text: string }[]) => unique(list.map((g) => PRONOUN[g.text.toLowerCase().replace(/['’].*$/, '')]).filter(Boolean));
    const [a, b] = [said(want), said(given)];
    if (a.length === 1 && b.length === 1 && a[0] !== b[0] && a[0] !== 'you') {
      const verb = serbian.find((t) => {
        const r = readingsOf(course.forms, t.word);
        return r.length > 0 && t.word !== 'da' && r.every((x) => x.cell.kind === 'verb' && x.cell.tense === 'pres' && who(x.cell) === a[0]);
      });
      const card = ['present-groups', 'im-verbs', 'biti-short'].find((id) => (course.grammar.get(id)?.unit.id ?? '~') <= unit);
      if (verb) notes.unshift({ text: `*${cap(verb.text)}* goes with ${WHO[a[0]]}: the verb says who.`, card });
    }
  }
  return { shown, notes: notes.slice(0, MOST_NOTES) };
}
