// New sentences for older words (content/practice): what each one practises, and how an
// answer is judged when there are several good ones.
import { taughtUpTo, type Course } from '../content/course.ts';
import { practiceExercise, type PracticeItem } from '../content/practice.ts';
import { grammarItem, wordItem } from '../progress/progress.ts';
import { foldDiacritics, normalize } from './answer.ts';
import { hasCyrillic, toLatin } from './cyrillic.ts';
import { evaluate, type Feedback } from './evaluate.ts';
import { readingsOf } from './forms.ts';
import { glossKey, segment } from './gloss.ts';
import { wordIndex } from './nearmiss.ts';

export interface PracticeWords {
  /** Items it practises: its words and its grammar card. */
  items: string[];
  /** Item → the form that stands in the sentence, where that is not the item itself. */
  as: Record<string, string>;
}

const cache = new WeakMap<PracticeItem, PracticeWords>();

export function practiceWords(course: Course, p: PracticeItem): PracticeWords {
  let found = cache.get(p);
  if (!found) {
    // A form that only a later unit teaches counts as the word met by now: "uči" as "učim".
    const { has } = taughtUpTo(course, p.id.slice(0, p.id.lastIndexOf('-')));
    const items = new Set<string>();
    const as: Record<string, string> = {};
    for (const s of segment(p.sr[0], has)) {
      if (s.key) items.add(wordItem(s.key));
      else
        for (const [w] of s.text.matchAll(/\p{L}+/gu)) {
          const word = course.formOf[glossKey(w)];
          if (!word || !has(word) || items.has(wordItem(word))) continue;
          items.add(wordItem(word));
          as[wordItem(word)] = glossKey(w);
        }
    }
    if (p.card) items.add(grammarItem(p.card));
    cache.set(p, (found = { items: [...items], as }));
  }
  return found;
}

/** A situation or a question can be answered in more ways than anyone can list. */
export const isOpen = (p: PracticeItem) => p.kind === 'tell' || p.kind === 'ask';

const folded = new WeakMap<Course, Map<string, string>>();
const fold = (w: string) => foldDiacritics(w).replaceAll('dj', 'd');

/** The dictionary words a written word can belong to; none when it is not Serbian the app knows. */
function familiesOf(course: Course, word: string): string[] {
  let byFold = folded.get(course);
  if (!byFold) folded.set(course, (byFold = new Map([...course.glossary.keys()].filter((k) => !k.includes(' ')).map((k) => [fold(k), k]))));
  const key = course.glossary.has(word) ? word : (byFold.get(fold(word)) ?? word);
  const { at } = wordIndex(course);
  const own = at.get(key);
  return [...(own ? [own.family, fold(own.family)] : []), ...readingsOf(course.forms, key).map((r) => fold(r.lemma))];
}

const wordsIn = (s: string) => normalize(hasCyrillic(s) ? toLatin(s) : s).split(' ').filter(Boolean);

/**
 * The sentence or question on screen, typed back. Elsewhere "umoran" and "umorna", or "dođi"
 * and "dođite", are both fine; where the task is to change just that, the old word is a mistake.
 */
function unchanged(p: PracticeItem, answer: string): boolean {
  if (!p.line) return false;
  const [given, shown] = [wordsIn(answer).map(fold), wordsIn(p.line).map(fold)];
  if (p.kind !== 'change') return given.join(' ') === shown.join(' ');
  const right = new Set(p.sr.flatMap(wordsIn).map(fold));
  return given.some((w) => shown.includes(w) && !right.has(w));
}

/**
 * Checks an answer. To an open question, one made of real words but not of the model's own is
 * neither right nor wrong: it is shown next to the model and doesn't count. The model's words
 * in a wrong form, or some of them missing, are a mistake as anywhere else.
 */
export function judge(course: Course, p: PracticeItem, answer: string): Feedback {
  const feedback = evaluate(practiceExercise(p), answer, course);
  if ((feedback.correct || feedback.unsure || isOpen(p)) && unchanged(p, answer)) return { correct: false, accentsOff: false, expected: p.sr[0] };
  if (feedback.correct || feedback.unsure || feedback.order || !isOpen(p)) return feedback;
  const words = wordsIn(answer);
  const model = new Set(p.sr.flatMap((s) => normalize(s).split(' ')).flatMap((w) => [fold(w), ...familiesOf(course, w)]));
  let other = 0;
  for (const w of words) {
    if (/^\d+$/.test(w)) continue;
    const families = familiesOf(course, w);
    if (!families.length) return feedback;
    if (!model.has(fold(w)) && !families.some((f) => model.has(f))) other++;
  }
  return other ? { ...feedback, unsure: true } : feedback;
}
