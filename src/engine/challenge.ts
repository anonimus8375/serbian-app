// Makes the exercises of a session earn their answer. The content says what is right; here
// each exercise gets wrong answers worth thinking about, chosen for the learner's level
// from words already met (see nearmiss.ts for what counts as fair).
import type { Course } from '../content/course.ts';
import { GAP, type Exercise } from '../content/schema.ts';
import { fillGap, tileWords } from '../content/texts.ts';
import { written } from '../content/names.ts';
import { foldDiacritics } from './answer.ts';
import { glossKey, keysIn } from './gloss.ts';
import { meaningParts } from './meaning.ts';
import { kindred, LOOSE_SR, lookAlike, nearMisses, relatedSets, sameShape, stems, wordIndex, type Word } from './nearmiss.ts';
import { shuffle, type Rng } from './random.ts';

/** Extra tiles per level; one more in the gold round, fewer when the sentence has new words. */
const EXTRA_TILES: Record<string, number> = { a1: 3, a2: 4, b1: 5, b2: 5 };
/** More than this doesn't fit on a small phone without scrolling. */
const MAX_TILES = 15;

export interface Challenge {
  course: Course;
  /** Words may come from the course up to this unit. */
  unit: string;
  rng: Rng;
  /** Has the learner met this word? */
  known: (key: string) => boolean;
  /** Does this Serbian use a word not met yet, in any form? Such wrong answers come last. */
  strange?: (serbian: string) => boolean;
  round?: number;
  /** The exercise shows words for the first time: go easier. */
  gentle?: boolean;
  /** Other sentences of the unit, as wrong answers for listening. */
  sentences?: readonly string[];
}

const lookCache = new WeakMap<Word, Word[]>();
/** Known words that look and sound almost like this one. */
function looksLike(course: Course, word: Word, unit: string): Word[] {
  let list = lookCache.get(word);
  if (!list) lookCache.set(word, (list = kindred(wordIndex(course), word).filter((w) => lookAlike(word.key, w.key))));
  return list.filter((w) => w.unit <= unit);
}

const level = (unit: string) => unit.slice(0, 2);
const wordsOf = (text: string) => text.match(/\p{L}+(?:['’]\p{L}+)*/gu) ?? [];

// ---------- Tiles ----------

type Lang = 'sr' | 'en';
const properCache = new WeakMap<Course, Record<Lang, Set<string>>>();

/** Words with a capital of their own ("Una", "Monday", "I'm"), not because they open a sentence. */
function proper(course: Course): Record<Lang, Set<string>> {
  const done = properCache.get(course);
  if (done) return done;
  const names: Record<Lang, Set<string>> = { sr: new Set(), en: new Set(['I']) };
  const small: Record<Lang, Set<string>> = { sr: new Set(), en: new Set() };
  const read = (lang: Lang, text: string) => {
    for (const m of text.matchAll(/(^|[.!?…:“„"(]\s*|\s)([\p{L}'’]+)/gu)) {
      if (/^\p{Ll}/u.test(m[2])) small[lang].add(m[2]);
      else if (/^\s$/.test(m[1])) names[lang].add(m[2]);
    }
  };
  for (const u of course.units) {
    for (const ex of u.lessons.flatMap((l) => l.exercises)) {
      if (ex.type === 'tiles' || ex.type === 'type') {
        const toSr = ex.direction === 'to-sr';
        read(toSr ? 'en' : 'sr', ex.prompt);
        for (const a of ex.accepted) read(toSr ? 'sr' : 'en', a);
      } else if (ex.type === 'listen') {
        read('sr', ex.text);
        read('en', ex.translation);
      }
    }
  }
  const people = Object.values(course.characters).filter((c) => !c.role).flatMap((c) => c.name.split(' ').slice(-1));
  for (const lang of ['sr', 'en'] as const) {
    for (const n of [...names[lang]]) if (small[lang].has(n.toLowerCase()) && !/^I\b/.test(n)) names[lang].delete(n);
    for (const p of people) names[lang].add(p);
  }
  properCache.set(course, names);
  return names;
}

/** The tiles of a sentence. No capital letter shows which one comes first. */
export function answerTiles(course: Course, sentence: string, lang: Lang): string[] {
  const names = proper(course)[lang];
  const own = (w: string) => names.has(w) || names.has(w.replace(/['’]s$/, '')) || /^\p{Lu}{2}/u.test(w) || (lang === 'sr' && written(glossKey(w)) !== glossKey(w));
  return tileWords(sentence).map((w) => (own(w) ? w : w.toLowerCase()));
}

const NOT_ME: Record<string, string[]> = {
  i: ['you', 'we', 'they'], you: ['I', 'we', 'they'], we: ['I', 'you', 'they'], they: ['I', 'you', 'we'], he: ['I', 'you', 'they'], she: ['I', 'you', 'they'],
  "i'm": ["you're", "we're", "they're"], "you're": ["I'm", "we're", "they're"], "we're": ["I'm", "you're", "they're"], "they're": ["I'm", "you're", "we're"], "he's": ["I'm", "they're"], "she's": ["I'm", "they're"], "it's": ["they're", "I'm"],
  "i've": ["you've", "they've"], "you've": ["I've", "we've"], "we've": ["I've", "you've"], "they've": ["I've", "we've"],
  "i'll": ["you'll", "they'll"], "you'll": ["I'll", "we'll"], "we'll": ["I'll", "you'll"], "they'll": ["I'll", "we'll"],
};
const NOT_MINE: Record<string, string[]> = { my: ['your', 'our'], your: ['my', 'our'], our: ['my', 'your'], their: ['our', 'my'], his: ['my', 'your'], her: ['my', 'your'] };
const POSSESSIVE = /(^|\s)(moj|tvoj|naš|vaš|njen|njihov|njegov)/i;
const TENSES = 'is was|are were|do did|don\'t didn\'t|doesn\'t didn\'t|isn\'t wasn\'t|aren\'t weren\'t|go went|goes went|come came|comes came|see saw|know knew|knows knew|get got|take took|takes took|give gave|say said|says said|tell told|think thought|thinks thought|buy bought|bring brought|eat ate|eats ate|drink drank|drinks drank|sleep slept|sleeps slept|speak spoke|speaks spoke|write wrote|lose lost|find found|make made|makes made|meet met|pay paid|want wanted|wants wanted|like liked|likes liked|live lived|lives lived|work worked|works worked|wait waited|call called|look looked|watch watched|cook cooked|ask asked|need needed'
  .split('|')
  .map((p) => p.split(' '));

/** Wrong English tiles: another person, another tense, words of the same kind. */
function englishTraps(ex: Extract<Exercise, { type: 'tiles' }>, c: Challenge): string[] {
  const answer = answerTiles(c.course, ex.accepted[0], 'en').map((w) => w.replace(/’/g, "'"));
  const low = answer.map((w) => w.toLowerCase());
  const index = wordIndex(c.course);
  const people: string[] = [];
  const tenses: string[] = [];
  // "Ne može se" is "you can't", but also "we can't" or "one can't".
  if (!/(^|\s)se(\s|[.,!?]|$)/i.test(ex.prompt)) for (const w of low) people.push(...shuffle(NOT_ME[w] ?? [], c.rng).slice(0, 1));
  if (POSSESSIVE.test(ex.prompt)) for (const w of low) people.push(...shuffle(NOT_MINE[w] ?? [], c.rng).slice(0, 1));
  const past = low.some((w) => /^(did|didn't|have|haven't|has|hasn't|had|\w+'ve|used|if|would|\w+'d|wouldn't)$/.test(w));
  if (!past) for (const [now, then] of TENSES) for (const w of low) if (w === now) tenses.push(then);
  if (!past) for (const [now, then] of TENSES) for (const w of low) if (w === then && !low.includes(now) && !/^(does|don't|do)/.test(now)) tenses.push(now);

  // The English of words that could stand in the Serbian sentence.
  const has = (k: string) => index.at.has(k) && index.at.get(k)!.unit <= c.unit;
  const prompt = keysIn(ex.prompt, has).map((k) => index.at.get(k)!);
  const taken = stems(`${ex.accepted.join(' ')} ${prompt.map((w) => w.meaning).join(' ')}`);
  const families = new Set(prompt.map((w) => w.family));
  const words: string[] = [];
  /** Adds a word's English as a tile, if it is a single word that can't be part of the answer. */
  const add = (w: Word): boolean => {
    if (!c.known(w.key) || families.has(w.family) || LOOSE_SR.has(w.key) || w.pos === 'interjection' || !w.stems.size) return false;
    const english = w.meaning.replace(/\([^()]*\)/g, ' ').split(/[,/]/)[0].trim().replace(/^(a|an|the|to|I|you|we|they)\s+/, '').trim();
    if (!/^[a-z][a-z-]+$/.test(english) || !stems(english).size || relatedSets(stems(english), taken) || words.includes(english)) return false;
    words.push(english);
    return true;
  };
  for (const target of shuffle(prompt.filter((w) => !w.chunk && w.stems.size), c.rng)) {
    let found = 0;
    for (const w of near(c.course, target, c.unit)) if (found < 2 && add(w)) found++;
  }
  // Little words only, or a phrase: something taught around the same time.
  const last = Math.max(0, ...prompt.map((w) => w.index));
  for (let i = last - 1; i >= 0 && words.length < 3; i--) if (index.list[i].pos && !index.list[i].chunk) add(index.list[i]);
  const lists = [shuffle(people, c.rng), shuffle(words, c.rng), shuffle(tenses, c.rng), []];
  const out: string[] = [];
  for (let i = 0; i < 12; i++) for (const l of lists) if (l[i] && !low.includes(l[i].toLowerCase()) && !out.includes(l[i])) out.push(l[i]);
  return out;
}

/** Words of the same kind taught so far, those taught around the same time first. */
export const near = (course: Course, target: Word, unit: string): Word[] => kindred(wordIndex(course), target).filter((w) => w.unit <= unit);

function tileCount(answer: number, c: Challenge): number {
  const most = (EXTRA_TILES[level(c.unit)] ?? 4) + (c.round && c.round > 2 ? 1 : 0) - (c.gentle ? 1 : 0);
  // At least two, even with a long sentence; a very short one needs a real choice too.
  return Math.max(2, Math.min(most, MAX_TILES - answer));
}

/** Serbian tiles that don't belong in the sentence. */
function serbianTraps(answer: string, english: string, count: number, c: Challenge, caseOnly = false): string[] {
  const ctx = { answer: wordsOf(answer).map(glossKey), english, caseOnly };
  const found = nearMisses(c.course, c.unit, ctx, c.rng, c.known);
  // Not more than two forms of one word: past that it stops being a sentence to build.
  const perTarget = new Map<Word, number>();
  const out: string[] = [];
  for (const m of found) {
    const n = perTarget.get(m.target) ?? 0;
    if (out.length >= count) break;
    if (n >= 2) continue;
    perTarget.set(m.target, n + 1);
    out.push(written(m.word.key));
  }
  return out;
}

// ---------- Listening ----------

/** How it sounds to a learner's ear: č and ć, đ and dž are too close to be told apart fairly. */
const heardAs = new Map<string, string>();
const heard = (text: string): string => {
  let h = heardAs.get(text);
  if (h === undefined) heardAs.set(text, (h = glossKey(text).replace(/ć/g, 'č').replace(/dž/g, 'đ').replace(/[^\p{L}\s]/gu, '')));
  return h;
};
/** Different to the ear, and not only by an accent the answer check would forgive. */
const tellApart = (a: string, b: string) => heard(a) !== heard(b) && foldDiacritics(glossKey(a)) !== foldDiacritics(glossKey(b));

/** The same sentence with one word in another form, or a look-alike: only the ear can tell. */
export function soundsLike(sentence: string, c: Challenge): string[] {
  const index = wordIndex(c.course);
  const out: string[] = [];
  for (const m of shuffle([...sentence.matchAll(/\p{L}+/gu)], c.rng)) {
    const word = index.at.get(glossKey(m[0]));
    if (!word || written(word.key) !== word.key) continue;
    const forms = (index.families.get(word.family) ?? []).filter((w) => w.unit <= c.unit && c.known(w.key));
    const looks = looksLike(c.course, word, c.unit).filter((w) => c.known(w.key));
    const other = shuffle([...forms, ...looks], c.rng).find((w) => tellApart(w.key, word.key));
    if (!other) continue;
    const text = /^\p{Lu}/u.test(m[0]) ? other.key[0].toUpperCase() + other.key.slice(1) : other.key;
    out.push(sentence.slice(0, m.index) + text + sentence.slice(m.index + m[0].length));
  }
  return out;
}

const sentenceCache = new Map<string, string[]>();
const keysOf = (sentence: string): string[] => {
  let keys = sentenceCache.get(sentence);
  if (!keys) sentenceCache.set(sentence, (keys = wordsOf(sentence).map(glossKey)));
  return keys;
};

/** Sentences that share words with this one and are about as long: easily mixed up by ear. */
export function similar(sentence: string, others: readonly string[]): string[] {
  const own = new Set(keysOf(sentence));
  const score = (o: string) => {
    const w = keysOf(o);
    return w.filter((x) => own.has(x)).length * 2 - Math.abs(w.length - own.size);
  };
  return [...new Set(others)].filter((o) => tellApart(o, sentence)).map((o) => ({ o, s: score(o) })).sort((a, b) => b.s - a.s).map((x) => x.o);
}

function listening(ex: Extract<Exercise, { type: 'listen' }>, c: Challenge): Exercise {
  if (ex.answer !== 'pick') return ex;
  const total = level(c.unit) === 'a1' ? 3 : 4;
  const variants = soundsLike(ex.text, c);
  const lines = similar(ex.text, [...(c.sentences ?? []), ...(ex.options ?? [])]);
  // Sentences with words nobody has taught yet only when there is nothing else.
  const met = lines.filter((l) => !c.strange?.(l));
  const wrong = [...new Set([...variants.slice(0, total - 2), ...met.slice(0, 3), ...variants, ...met, ...lines])];
  const unlike = wrong.filter((w, i) => tellApart(w, ex.text) && wrong.findIndex((o) => heard(o) === heard(w)) === i).slice(0, total - 1);
  return { ...ex, options: shuffle([ex.text, ...unlike], c.rng) };
}

// ---------- Gaps, replies, pairs ----------

function gap(ex: Extract<Exercise, { type: 'fill' }>, c: Challenge): Exercise {
  const [right] = ex.accepted;
  const full = fillGap(ex.text, right);
  const index = wordIndex(c.course);
  if (!ex.options) {
    // Typed: another known word with the very same meaning and form is right too.
    const word = index.at.get(glossKey(right));
    if (!word) return ex;
    const parts = new Set(meaningParts(c.course.glossary.get(word.key)!.en));
    const twins = near(c.course, word, c.unit).filter((w) => w.family !== word.family && meaningParts(c.course.glossary.get(w.key)!.en).some((p) => parts.has(p)));
    return twins.length ? { ...ex, accepted: [...ex.accepted, ...twins.map((w) => written(w.key))] } : ex;
  }
  const missing = 4 - ex.options.length;
  if (missing <= 0 || right.includes(' ') || !index.at.has(glossKey(right))) return ex;
  // Other forms of the missing word, or of the wrong options: "na, u" gets no made-up third.
  const start = wordsOf(ex.text.split(GAP)[0]).length;
  const ctx = { answer: wordsOf(full).map(glossKey), english: ex.translation };
  const target = index.at.get(glossKey(right))!;
  if (ctx.answer[start] !== target.key) return ex;
  const more = nearMisses(c.course, c.unit, ctx, c.rng, c.known)
    .filter((m) => m.kind === 'form' && m.target === target)
    .map((m) => written(m.word.key))
    .filter((w) => !ex.options!.some((o) => glossKey(o) === glossKey(w)));
  // At the start of a sentence every option gets a capital, or the odd one out is the answer.
  const like = (w: string) => (/^\p{Lu}/u.test(right) ? w[0].toUpperCase() + w.slice(1) : w);
  return more.length ? { ...ex, options: shuffle([...ex.options, ...more.slice(0, missing).map(like)], c.rng) } : ex;
}

/** One-word replies ("Mačka.") that nobody would pick make way for a slip in the right one. */
function reply(ex: Extract<Exercise, { type: 'dialogue' }>, c: Challenge): Exercise {
  const right = ex.options[ex.correct];
  if (ex.buildWith) return { ...ex, buildWith: [...serbianTraps(right, '', 3, c, true), ...ex.buildWith.filter((w) => !LOOSE_SR.has(glossKey(w)))].filter((w, i, all) => all.indexOf(w) === i).slice(0, 4) };
  const fine = new Set([ex.correct, ...(ex.alsoCorrect ?? [])]);
  const size = wordsOf(right).length;
  if (size < 3) return ex;
  const weak = ex.options.findIndex((o, i) => !fine.has(i) && wordsOf(o).length === 1);
  if (weak < 0) return ex;
  const ctx = { answer: wordsOf(right).map(glossKey), english: '', caseOnly: true };
  for (const m of nearMisses(c.course, c.unit, ctx, c.rng, c.known)) {
    const text = right.replace(/\p{L}+/gu, (w) => (glossKey(w) !== m.target.key ? w : /^\p{Lu}/u.test(w) ? m.word.key[0].toUpperCase() + m.word.key.slice(1) : written(m.word.key)));
    if (ex.options.includes(text)) continue;
    // "Dosadno." by itself is as good as "Dosadan."
    if (m.target.pos === 'adjective' && new RegExp(`(?<!\\p{L})${m.target.key}[.,!?…:]`, 'iu').test(right)) continue;
    return { ...ex, options: ex.options.map((o, i) => (i === weak ? text : o)) };
  }
  return ex;
}

/** Five pairs at least: with three, the last two match themselves. */
function pairs(ex: Extract<Exercise, { type: 'match' }>, c: Challenge): Exercise {
  if (ex.pairs.length >= 5) return ex;
  const index = wordIndex(c.course);
  const out = [...ex.pairs];
  const used = ex.pairs.flatMap(([sr]) => index.at.get(glossKey(sr)) ?? []);
  if (used.length < ex.pairs.length) return ex; // not single glossary words: leave them
  const taken = ex.pairs.map(([, en]) => stems(en));
  for (const target of shuffle(used, c.rng)) {
    for (const w of near(c.course, target, c.unit)) {
      if (out.length >= 5) break;
      if (!c.known(w.key) || !w.stems.size || LOOSE_SR.has(w.key) || used.some((u) => u.family === w.family) || taken.some((t) => relatedSets(t, w.stems))) continue;
      out.push([written(w.key), w.meaning]);
      used.push(w);
      taken.push(w.stems);
      break;
    }
  }
  return { ...ex, pairs: out };
}

/** The same exercise with wrong answers worth thinking about. What is right never changes. */
export function sharpen(ex: Exercise, c: Challenge): Exercise {
  switch (ex.type) {
    case 'tiles': {
      const count = tileCount(tileWords(ex.accepted[0]).length, c);
      const traps = ex.direction === 'to-sr' ? serbianTraps(ex.accepted[0], ex.prompt, count, c) : englishTraps(ex, c).slice(0, count);
      // Too few good traps: the lesson's own extra tiles fill up.
      const own = ex.distractors.filter((d) => !LOOSE_SR.has(glossKey(d)));
      return { ...ex, distractors: [...new Set([...traps, ...(ex.direction === 'to-sr' && c.strange ? [...own.filter((d) => !c.strange!(d)), ...own] : own)])].slice(0, count) };
    }
    case 'listen':
      return listening(ex, c);
    case 'fill':
      return gap(ex, c);
    case 'dialogue':
      return reply(ex, c);
    case 'match':
      return pairs(ex, c);
    default:
      return ex;
  }
}

const PERSON = /^(i|you|he|she|it|we|they|he\/she|he, she)(\s|'(m|re|s|ve|ll)\b\s*)/;
/** "am" and "I am", "know" and "they know": too close for a question about one word. */
function sameWithoutPerson(a: string, b: string): boolean {
  const [x, y] = [a.replace(PERSON, ''), b.replace(PERSON, '')];
  return x === y && (x === a || y === b);
}

const optionCache = new WeakMap<Word, Word[]>();

/** Everything taught up to a word that can stand next to it as a wrong option, nearest first. */
function optionPool(course: Course, word: Word): Word[] {
  let pool = optionCache.get(word);
  if (!pool) {
    const { list } = wordIndex(course);
    const fair = (w: Word) =>
      w !== word && foldDiacritics(w.key) !== foldDiacritics(word.key) && w.unit <= word.unit && w.meaning !== word.meaning && !w.bare.some((b) => word.bare.some((o) => o === b || sameWithoutPerson(o, b))) && (w.family === word.family || !relatedSets(w.stems, word.stems));
    pool = [];
    for (let d = 1; d < list.length && pool.length < 40; d++) {
      for (const w of [list[word.index - d], list[word.index + d]]) if (w && w.chunk === word.chunk && fair(w)) pool.push(w);
      if (d > 600) break;
    }
    // The first lessons have few words: take what there is.
    if (pool.length < 3) pool.push(...list.slice(0, word.index + 40).filter((w) => w.chunk !== word.chunk && fair(w)).slice(-6));
    const forms = word.chunk ? [] : (wordIndex(course).families.get(word.family) ?? []).filter(fair);
    pool.push(...forms.filter((w) => !pool!.includes(w)));
    optionCache.set(word, pool);
  }
  return pool;
}

/** Wrong options for a question about one word: other persons, look-alikes, words of the same kind. */
export function wrongOptions(course: Course, word: Word, rng: Rng): Word[] {
  const pool = optionPool(course, word);
  const start = (w: Word) => foldDiacritics(w.key).slice(0, 3);
  const forms = pool.filter((w) => !word.chunk && w.family === word.family);
  const others = pool.filter((w) => w.family !== word.family);
  const own = word.key.split(' ');
  const looks = others.filter((w) => lookAlike(word.key, w.key) || (word.chunk ? w.key.split(' ').some((p) => own.includes(p)) : start(w) === start(word)));
  // "to compare" next to three past tenses would answer itself: same kind of form first.
  const kind = others.filter((w) => w.pos === word.pos && sameShape(word, w)).concat(others.filter((w) => w.pos === word.pos && !sameShape(word, w)));
  return [...new Set([...shuffle(forms, rng).slice(0, 1), ...shuffle(looks, rng).slice(0, 1), ...shuffle(kind.slice(0, 8), rng), ...others])];
}
