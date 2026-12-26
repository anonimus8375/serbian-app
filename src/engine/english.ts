// Typed English is there to show that the Serbian was understood, not to test English. So
// contractions, articles, British or American words and "I work" for "I'm working"
// (Serbian has one present) all count as the same.
import type { Answers } from '../content/answers.ts';
import { normalize } from './answer.ts';
import { stem } from './nearmiss.ts';

const set = (words: string) => new Set(words.split(' '));

const SHORT: Record<string, string> = {
  "can't": 'can not', cannot: 'can not', "won't": 'will not', "shan't": 'will not', "let's": 'let us', gonna: 'going to', wanna: 'want to',
};
/** "'s" is "is" after these, and shows whose it is after anything else. */
const IS = set('it he she that this what where who when how there here everything something nothing everyone nobody');
const ARTICLES = set('a an the');
const PRONOUNS = set('i you he she it we they');
const BELIEVE = set('think thinks thought say says said hope hopes hoped know knows knew afraid glad sorry sure see believe');
const NOT_VERB = set('morning evening something nothing everything anything king ring thing wedding building boring interesting amazing sibling ceiling during');

function words(text: string): string[] {
  const out: string[] = [];
  for (const w of text.toLowerCase().replace(/[’‘]/g, "'").match(/[\p{L}\d]+(?:'\p{L}+)*'?/gu) ?? []) {
    const [, base, end] = /^(.*?)'(m|re|ve|ll|d|s)$/.exec(w) ?? [];
    if (SHORT[w]) out.push(...SHORT[w].split(' '));
    else if (/n't$/.test(w)) out.push(w.slice(0, -3), 'not');
    else if (end === 'm') out.push(base, 'am');
    else if (end === 're') out.push(base, 'are');
    else if (end === 've') out.push(base, 'have');
    else if (end === 'll') out.push(base, 'will');
    else if (end === 'd') out.push(base, 'would');
    else if (end === 's' && IS.has(base)) out.push(base, 'is');
    else out.push(normalize(w));
  }
  return out;
}

const known = new WeakMap<Answers, Map<string, { from: string[]; to: string }[]>>();
function groups(answers: Answers) {
  let byStart = known.get(answers);
  if (!byStart) {
    known.set(answers, (byStart = new Map()));
    for (const group of answers.sameEnglish) {
      const to = words(group[0]).join('_');
      for (const g of group) {
        const from = words(g).filter((w) => !ARTICLES.has(w));
        byStart.set(from[0], [...(byStart.get(from[0]) ?? []), { from, to }].sort((a, b) => b.from.length - a.from.length));
      }
    }
  }
  return byStart;
}

/** "I'm reading" and "I read" → "i ~read". */
function plain(text: string, answers: Answers): string[] {
  let list = words(text).filter((w) => !ARTICLES.has(w));
  list = list.filter((w, i) => !(w === 'got' && /^(have|has)$/.test(list[i - 1] ?? '')) && !(w === 'that' && BELIEVE.has(list[i - 1] ?? '') && i < list.length - 1));
  const byStart = groups(answers);
  const same: string[] = [];
  for (let i = 0; i < list.length; ) {
    const hit = byStart.get(list[i])?.find((g) => g.from.every((w, k) => list[i + k] === w));
    same.push(hit?.to ?? list[i]);
    i += hit?.from.length ?? 1;
  }
  return same;
}

function present(list: string[]): string[] {
  const helper = list.findIndex((w) => /^(am|is|are)$/.test(w));
  if (helper >= 0) {
    // At most the subject and "not" stand between "are" and "working".
    const verb = list.findIndex((w, i) => i > helper && i <= helper + 3 && /ing$/.test(w) && !NOT_VERB.has(w));
    if (verb > 0) return list.flatMap((w, i) => (i === helper ? [] : i === verb ? [`~${stem(w).replace(/e$/, '')}`] : [w]));
  }
  // "Do you work", "I do not work"
  return list.filter((w, i) => !(/^(do|does)$/.test(w) && (PRONOUNS.has(list[i + 1] ?? '') || list[i + 1] === 'not')));
}

const sameVerb = (a: string, b: string) => {
  const [ing, other] = a.startsWith('~') ? [a.slice(1), b] : [b.slice(1), a];
  return other.startsWith('~') ? other.slice(1) === ing : !/ed$/.test(other) && [other, other.replace(/s$/, ''), other.replace(/es$/, '')].some((o) => o.replace(/e$/, '') === ing);
};

export function matchEnglish(input: string, accepted: readonly string[], answers: Answers): boolean {
  const given = plain(input, answers);
  if (!given.length) return false;
  const simple = present(given);
  return accepted.some((a) => {
    const model = plain(a, answers);
    if (model.join(' ') === given.join(' ')) return true;
    const m = present(model);
    return m.length === simple.length && m.every((w, i) => w === simple[i] || ((w.startsWith('~') || simple[i].startsWith('~')) && sameVerb(w, simple[i])));
  });
}
