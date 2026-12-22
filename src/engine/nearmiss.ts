// Plausible wrong answers: other forms of the same word, look-alikes and words of the same
// kind the learner already knows. The hard part is fairness: a wrong answer must really be
// wrong, so anything that could make a second right sentence is left out.
import type { Course } from '../content/course.ts';
import { foldDiacritics } from './answer.ts';
import { glossKey } from './gloss.ts';
import { bareParts, shortMeaning } from './meaning.ts';
import { shuffle, type Rng } from './random.ts';

export interface Word {
  key: string;
  unit: string;
  index: number;
  chunk: boolean;
  /** Short meaning, as asked in exercises. */
  meaning: string;
  bare: string[];
  /** Everything between brackets: "as object", "feminine", "informal". */
  label: string;
  /** Meaningful English words in the whole entry, cut to their stem. */
  stems: Set<string>;
  /** Forms of one dictionary word share it: šuma, šumu, šume. */
  family: string;
  pos: string;
}

interface Index {
  list: Word[];
  at: Map<string, Word>;
  families: Map<string, Word[]>;
  byPos: Map<string, Word[]>;
}

// ---------- English helpers ----------

const STOP = new Set(
  'a an the to of in on at for with from by and or but not no be am is are was were been being do does did have has had will would can could may i you he she it we they me him her us them my your his its our their this that these those there here who what which when where why how so very also just as if than then some any one ones someone something somebody s t m re ve ll d don isn masculine feminine neuter genitive dative locative instrumental plural singular object subject informal formal polite location form words'.split(' '),
);

const IRREGULAR: Record<string, string> = {
  went: 'go', gone: 'go', goes: 'go', came: 'come', saw: 'see', seen: 'see', knew: 'know', known: 'know', got: 'get', took: 'take', taken: 'take', gave: 'give', given: 'give', said: 'say', told: 'tell', thought: 'think', bought: 'buy', brought: 'bring', ate: 'eat', eaten: 'eat', drank: 'drink', drunk: 'drink', slept: 'sleep', spoke: 'speak', spoken: 'speak', wrote: 'write', written: 'write', left: 'leave', lost: 'lose', found: 'find', made: 'make', met: 'meet', paid: 'pay', children: 'child', kids: 'child', kid: 'child', people: 'person', men: 'man', women: 'woman', mum: 'mother', mom: 'mother', dad: 'father', better: 'good', best: 'good', well: 'good', felt: 'feel', forgot: 'forget', forgotten: 'forget', heard: 'hear', sat: 'sit', stood: 'stand', ran: 'run', sold: 'sell', sent: 'send', kept: 'keep', broke: 'break', broken: 'break', fell: 'fall', fallen: 'fall', won: 'win', began: 'begin', started: 'begin', start: 'begin', starts: 'begin', starting: 'begin',
};

/** Groups of English words close enough to translate the same Serbian: never each other's trap. */
const SAME = [
  'big large great', 'small little tiny', 'house home', 'street road', 'nice lovely pretty beautiful good fine great kind sweet', 'quick fast quickly', 'talk speak say tell chat', 'look watch see', 'job work', 'flat apartment', 'shop store', 'car vehicle', 'coat jacket', 'tasty delicious', 'glad happy', 'maybe perhaps', 'need must have should', 'want like would love wish', 'mistake error', 'ill sick', 'now right', 'everything all whole every', 'like love adore', 'near close by next', 'dear expensive', 'trip journey travel', 'buddy friend mate pal', 'guy man boy lad', 'girl woman', 'film movie', 'answer reply', 'finish end over', 'begin start', 'learn study', 'dinner lunch meal', 'bag purse', 'phone call mobile', 'crazy mad', 'later after afterwards', 'before ago earlier', 'only just', 'again more another once', 'always every', 'also too', 'really truly very quite', 'sure certain', 'wait hold', 'put place set', 'bring take carry', 'come arrive get reach', 'go leave walk', 'hurt pain ache', 'angry mad cross', 'stay remain', 'money cash', 'doctor physician', 'town city', 'centre center downtown', 'holiday vacation', 'part piece', 'problem trouble matter', 'easy simple light', 'hard difficult heavy', 'cold chilly', 'warm hot', 'interesting exciting', 'person man human', 'thing stuff', 'clean tidy', 'choose pick', 'try attempt', 'ask question', 'plan idea', 'neighbour neighbor', 'wrap pack', 'goal shot hit', 'smell scent aroma fragrance', 'grandad granddad grandpa grandfather', 'granny grandma grandmother', 'leg foot', 'arm hand', 'boss manager director', 'sofa couch', 'rent hire', 'fix repair mend', 'shout yell scream', 'pick gather', 'lift elevator', 'bill receipt invoice', 'ticket card', 'silly stupid', 'clever smart', 'noise noisy loud', 'awful terrible horrible', 'wonderful great marvellous', 'normal ordinary usual', 'often frequently',
].map((g) => new Set(g.split(' ')));

export function stem(word: string): string {
  const w = IRREGULAR[word] ?? word;
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3).replace(/([^aeiouls])\1$/, '$1');
  if (w.length > 4 && w.endsWith('ied')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2).replace(/([^aeiouls])\1$/, '$1');
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(s|x|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

/** "worked", "works" → the same as "work", and "make" → "mak" like "making". */
const root = (word: string) => stem(word).replace(/e$/, '');

export function stems(english: string): Set<string> {
  const words = english.toLowerCase().replace(/’/g, "'").match(/[a-z]+/g) ?? [];
  const out = new Set<string>();
  for (const w of words) if (!STOP.has(w)) out.add(root(w));
  return out;
}

/** Each word with everything it could be confused with in translation, itself included. */
const senses = new Map<string, Set<string>>();
const linkSenses = (roots: string[]) => {
  for (const r of roots) senses.set(r, new Set([...(senses.get(r) ?? []), ...roots]));
};
for (const g of SAME) linkSenses([...g].map(root));

/** Could words of these two sets translate the same thing? */
export function relatedSets(a: Set<string>, b: Set<string>): boolean {
  for (const x of a) {
    if (b.has(x)) return true;
    for (const y of senses.get(x) ?? []) if (b.has(y)) return true;
  }
  return false;
}

// ---------- The index ----------

const cache = new WeakMap<Course, Index>();

const prefix = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
};

export function wordIndex(course: Course): Index {
  let index = cache.get(course);
  if (index) return index;
  const list: Word[] = [];
  const at = new Map<string, Word>();
  const families = new Map<string, Word[]>();
  const byPos = new Map<string, Word[]>();
  const byStart = new Map<string, Word[]>();
  for (const [key, g] of course.glossary) {
    const chunk = key.includes(' ');
    const w: Word = {
      key,
      unit: g.unit,
      index: list.length,
      chunk,
      meaning: shortMeaning(g.en),
      bare: bareParts(g.en),
      label: [...g.en.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].toLowerCase()).join('; '),
      stems: stems(g.en.replace(/:[^;]*/g, ' ')),
      family: g.vocab ?? key,
      pos: g.pos ?? '',
    };
    const start = byStart.get(key.slice(0, 2)) ?? [];
    // The extra-word lessons also hang helper words on their dictionary word ("slabo" in the
    // sentence for "nosorog"): a real form looks like the others or means the same.
    const kinOf = g.vocab && !chunk ? families.get(g.vocab) : undefined;
    const stray = !!kinOf && !kinOf.some((o) => prefix(o.key, key) >= 2 || [...w.stems].some((s) => o.stems.has(s)));
    if (stray) [w.family, w.pos] = [key, ''];
    if ((!g.vocab || stray) && !chunk) {
      // "razumeš" next to "razumem": same beginning and a shared English word.
      const kin = start
        .filter((o) => !o.chunk && prefix(o.key, key) >= (Math.min(o.key.length, key.length) < 4 ? Math.max(2, Math.max(o.key.length, key.length) - 3) : Math.max(3, Math.min(o.key.length, key.length) - 2)) && [...w.stems].some((s) => o.stems.has(s)))
        .sort((a, b) => prefix(b.key, key) - prefix(a.key, key))[0];
      if (kin) [w.family, w.pos] = [kin.family, kin.pos];
    }
    byStart.set(key.slice(0, 2), [...start, w]);
    list.push(w);
    at.set(key, w);
    if (!chunk) families.set(w.family, [...(families.get(w.family) ?? []), w]);
    if (!chunk && w.pos) byPos.set(w.pos, [...(byPos.get(w.pos) ?? []), w]);
  }
  // The dictionary knows synonyms too: "to wrap, to pack" in one entry.
  for (const w of list) {
    const single = w.bare.map((b) => [...stems(b)]).filter((s) => s.length === 1).map(([s]) => s);
    if (single.length > 1) linkSenses(single);
  }
  cache.set(course, (index = { list, at, families, byPos }));
  return index;
}

// ---------- Are they really different? ----------

/** Labels that say who is speaking or to whom: both forms are often right. */
const SOCIAL = /informal|calling|vocative|polite|formal|friend|\bvi\b|several|you all|slang|casual|short|stressed|strong|spoken|emphatic|before a noun|old word|to a (man|woman)/;
const GENDER = /masculine|feminine|neuter|\bman\b|\bwoman\b|male|female/;
const CASE = /object|genitive|dative|location|locative|instrumental|\bafter\b|calling|in dates|\bto\b|\bof\b|with sa/;
const GENITIVE = /genitive|\bof\b|after (kilo|\d|5|numbers|malo)|some|in dates|kilo/;
const PREPOSITION = new Set('u na sa s kod iz od do za o po pre posle bez pored ispred iza iznad ispod između kroz preko oko protiv zbog'.split(' '));

/**
 * Small words that can be added to or dropped from many a right sentence, or swapped for
 * each other without a clear mistake.
 */
export const LOOSE_SR = new Set(
  'ja ti on ona ono mi vi oni one a i pa ali baš sad sada već samo još li to ovo ovaj ova taj ta evo eto eno bre brate molim hajde ajde hej e ma o da se sa s onda ipak dakle znači inače možda stvarno zaista vrlo jako mnogo puno previše svoj svoja svoje svoju svog svoga bar čak tu ovde tamo onde nego no te jer što šta koji koja koje kako gde kad kada ako dok gotovo skoro prosto jednostavno uopšte jedan jedna jedno jednu'.split(' '),
);

/** Helper verbs and short pronouns: other forms of them are good traps, other words aren't. */
const HELPERS = new Set('sam si je smo ste su nisam nisi nije nismo niste nisu bio bila bilo bili bile biti budem budeš bude budemo budete budu bih bi bismo biste ću ćeš će ćemo ćete neću nećeš neće nećemo nećete me te ga mu joj nas vas nam vam ih im nju nje njih mene tebe meni tebi'.split(' '));

const OWNERS: Record<string, string> = { moj: 'my|mine', tvoj: 'your|yours', naš: 'our|ours', vaš: 'your|yours' };

/** "Moja" for "tvoja": whose it is, when the English says so. */
function otherOwner(target: Word, ctx: Context, index: Index): Word[] {
  const m = /^(moj|tvoj|naš|vaš)(\p{L}*)$/u.exec(target.key);
  if (!m || !new RegExp(`\\b(${OWNERS[m[1]]})\\b`, 'i').test(ctx.english)) return [];
  return Object.keys(OWNERS)
    .filter((o) => OWNERS[o] !== OWNERS[m[1]])
    .flatMap((o) => index.at.get(o + m[2]) ?? []);
}

export interface Context {
  /** The right sentence, in lower case words. */
  answer: string[];
  /** Its English, to tell which other words could translate it too. */
  english: string;
  /** Without an English prompt (a reply), only a wrong case is surely wrong. */
  caseOnly?: boolean;
}

const words = (text: string) => glossKey(text).match(/\p{L}+(?:'\p{L}+)*/gu) ?? [];

/** Another form of a word of the sentence, put in its place: surely wrong? */
function wrongForm(target: Word, other: Word, ctx: Context, index: Index): boolean {
  if (other.key === target.key || other.pos === 'interjection') return false;
  const labels = `${target.label}; ${other.label}`;
  if (SOCIAL.test(labels)) return false;
  const i = ctx.answer.indexOf(target.key);
  const before = ctx.answer[i - 1];
  const sameMeaning = target.bare.some((b) => other.bare.includes(b));
  // "Nema dece" by the book, "nema decu" in the street.
  if (sameMeaning && target.pos !== 'adjective' && ctx.answer.some((w) => /^nem(a|am|aš|amo|ate|aju|alo)$/.test(w))) return false;
  // "Jedan kratak roman" and "jedan kratki roman".
  const long = (w: Word) => w.key.endsWith('i');
  const short = (w: Word) => !/[aeiou]$/.test(w.key);
  if (target.pos === 'adjective' && ((long(target) && short(other)) || (short(target) && long(other)))) return false;
  if (ctx.caseOnly) {
    // "Kad budem znao" and "kad bude znao": another subject, but a good sentence.
    if (target.pos === 'verb' || /^bud/.test(target.key)) return false;
    // "Kupio bih kuće": several houses, why not.
    if (/u$/.test(target.key) && /e$/.test(other.key)) return false;
  }
  // "Imaš li hleb?" and "Imaš li hleba?" are both fine: a genitive only after a preposition.
  if (GENITIVE.test(labels) && !PREPOSITION.has(before ?? '')) return false;
  if (sameMeaning) {
    if (GENDER.test(labels) && target.pos !== 'pronoun') {
      const next = index.at.get(ctx.answer[i + 1] ?? '');
      const beforeNoun = target.pos === 'adjective' && next?.pos === 'noun';
      // "I'm tired": umoran or umorna, depending on who speaks.
      if (ctx.caseOnly && !beforeNoun) return false;
      if (!beforeNoun && (!/\b(he|she|he's|she's)\b/i.test(ctx.english) || /\b(i|i'm|i've|you|you're|we|we're|they|they're|it|it's)\b/i.test(ctx.english))) return false;
      return true;
    }
    return CASE.test(labels);
  }
  if (ctx.caseOnly) return false;
  // "Želim raditi" next to "Želim da radim".
  if (other.pos === 'verb' && /(ti|ći)$/.test(other.key)) return false;
  const you = (w: Word) => /\byou\b/.test(`${w.meaning} ${w.label}`);
  if (you(target) && you(other)) return false;
  // "Prvo proveri" and "prvo proveriš" can both tell somebody what to do.
  if (you(other) && target.pos === 'verb' && !/\b(i|you|he|she|it|we|they|\w+'(m|re|s|ll|ve))\b/i.test(ctx.english)) return false;
  // Its own meaning is what the prompt says: "radiću" for "ću da radim".
  const english = ` ${words(ctx.english).join(' ')} `;
  if ([...other.bare, other.meaning.replace(/[()]/g, '')].some((b) => b.trim().includes(' ') && english.includes(` ${words(b).join(' ')} `))) return false;
  return true;
}

/** A word that isn't in the sentence: could it stand for one that is? */
function wrongWord(other: Word, prompt: Set<string>, families: Set<string>, answer: Word[]): boolean {
  if (LOOSE_SR.has(other.key) || other.chunk || families.has(other.family)) return false;
  if (other.pos === 'interjection' || other.pos === 'particle' || !other.stems.size) return false;
  if (SOCIAL.test(other.label) && /slang|old word/.test(other.label)) return false;
  if (relatedSets(other.stems, prompt)) return false;
  return !answer.some((w) => w.bare.some((b) => other.bare.includes(b)) || relatedSets(w.stems, other.stems));
}

/** One letter changed, added, dropped or swapped ("sat", "sad"), accents aside. */
export function lookAlike(a: string, b: string): boolean {
  if (a === b || Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false;
  const [x, y] = [foldDiacritics(a), foldDiacritics(b)];
  const start = prefix(x, y);
  let end = 0;
  while (end < Math.min(x.length, y.length) - start && x[x.length - 1 - end] === y[y.length - 1 - end]) end++;
  const left = Math.max(x.length, y.length) - start - end;
  return left <= 1 && (a.length > 3 || start + end >= 2);
}

export interface NearMiss {
  word: Word;
  /** The word of the sentence it is mistaken for. */
  target: Word;
  kind: 'form' | 'look' | 'kin';
}

/** Near-misses for a Serbian sentence, best first; all from words taught up to `unit`. */
export function nearMisses(course: Course, unit: string, ctx: Context, rng: Rng, known: (key: string) => boolean = () => true): NearMiss[] {
  const index = wordIndex(course);
  const answer = [...new Set(ctx.answer)].map((k) => index.at.get(k)).filter((w): w is Word => !!w && !w.chunk);
  const inAnswer = new Set(ctx.answer);
  const families = new Set(answer.map((w) => w.family));
  const prompt = stems(ctx.english);
  // Accents aren't counted as mistakes, so "posto" would pass for "pošto".
  const folded = new Set(ctx.answer.map(foldDiacritics));
  const usable = (w: Word) => w.unit <= unit && !inAnswer.has(w.key) && !folded.has(foldDiacritics(w.key)) && known(w.key);

  const forms: NearMiss[] = [];
  const looks: NearMiss[] = [];
  const kin: NearMiss[] = [];
  const spare: NearMiss[] = [];
  for (const target of shuffle(answer, rng)) {
    const family = shuffle(index.families.get(target.family) ?? [], rng);
    for (const word of family) if (usable(word) && wrongForm(target, word, ctx, index)) forms.push({ word, target, kind: 'form' });
    looks.push(...otherOwner(target, ctx, index).filter(usable).map((word): NearMiss => ({ word, target, kind: 'look' })));
    if (ctx.caseOnly || LOOSE_SR.has(target.key) || HELPERS.has(target.key) || target.pos === 'pronoun') continue;
    // Words of the same kind, taught around the same time: usually the same topic. Those
    // in the same case or person first, then the others.
    const same = kindred(index, target).filter((w) => w.unit <= unit && usable(w) && wrongWord(w, prompt, families, answer));
    const [fits, rest] = [same.filter((w) => sameShape(target, w)), same.filter((w) => !sameShape(target, w))];
    kin.push(...fits.slice(0, 4).map((word): NearMiss => ({ word, target, kind: 'kin' })));
    spare.push(...[...fits.slice(4), ...rest].slice(0, 4).map((word): NearMiss => ({ word, target, kind: 'kin' })));
    looks.push(...same.filter((w) => lookAlike(target.key, w.key)).map((word): NearMiss => ({ word, target, kind: 'look' })));
  }
  // A sentence of little words only ("Kako ti je?"): something from the same lessons.
  if (!ctx.caseOnly && kin.length + spare.length + forms.length < 4) {
    const last = answer.reduce((max, w) => Math.max(max, w.index), 0);
    for (let i = Math.min(index.list.length - 1, last + 30), found = 0; i >= 0 && found < 6; i--) {
      const word = index.list[i];
      if (!word.pos || !usable(word) || !wrongWord(word, prompt, families, answer)) continue;
      spare.push({ word, target: word, kind: 'kin' });
      found++;
    }
  }
  // Turn by turn over the words of the sentence, so the traps aren't all on one of them.
  const spread = (list: NearMiss[]) => {
    const groups = new Map<Word, NearMiss[]>();
    for (const m of list) groups.set(m.target, [...(groups.get(m.target) ?? []), m]);
    const out: NearMiss[] = [];
    for (let i = 0; out.length < list.length; i++) for (const g of groups.values()) if (g[i]) out.push(g[i]);
    return out;
  };
  const once = new Set<string>();
  return [...interleave(spread(forms), [...spread(looks), ...spread(kin)]), ...spread(spare)].filter((m) => !once.has(m.word.key) && once.add(m.word.key));
}

const kinCache = new WeakMap<Word, Word[]>();

/** Words of the same part of speech, those taught around the same time first. */
export function kindred(index: Index, target: Word): Word[] {
  let list = kinCache.get(target);
  if (!list) {
    list = [];
    const all = index.byPos.get(target.pos) ?? [];
    // Both ways from the word itself: the list is in teaching order.
    let down = all.findLastIndex((w) => w.index < target.index);
    let up = all.findIndex((w) => w.index > target.index);
    if (up < 0) up = all.length;
    while (list.length < 160 && (down >= 0 || up < all.length)) {
      const back = down >= 0 && (up >= all.length || target.index - all[down].index <= all[up].index - target.index);
      list.push(back ? all[down--] : all[up++]);
    }
    kinCache.set(target, list);
  }
  return list;
}

/** Nouns in the same case, verbs in the same person: a wrong word that would fit the grammar. */
export function sameShape(a: Word, b: Word): boolean {
  if (a.pos !== 'noun' && a.pos !== 'adjective' && a.pos !== 'verb') return true;
  return a.key.at(-1) === b.key.at(-1) || a.label === b.label;
}

function interleave<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(...a.slice(i, i + 1), ...b.slice(i, i + 1));
  return out;
}
