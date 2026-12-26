// Checks an answer for every exercise type that has a single answer. Matching,
// conversations, roleplays and longer texts are interactive: their components report the result.
import type { Course } from '../content/course.ts';
import { fillGap, promptKey } from '../content/texts.ts';
import type { Exercise } from '../content/schema.ts';
import { checkAnswer } from './answer.ts';
import { hasCyrillic, toLatin } from './cyrillic.ts';
import { matchEnglish } from './english.ts';
import { glossKey } from './gloss.ts';
import { sameShape, wordIndex } from './nearmiss.ts';
import { rephrase } from './rephrase.ts';
import { matchSerbian, mixesYou, type SerbianContext } from './serbian.ts';

export interface Feedback {
  correct: boolean;
  /** Right, but typed without the proper č ć š ž đ. */
  accentsOff: boolean;
  /** The right answer to show (a full sentence where possible). */
  expected: string;
  /** Right, but not the way the course says it: worth seeing both. */
  another?: boolean;
  /** Neither right nor wrong: the rules can't tell. It is never graded, and the course's own sentence is shown. */
  unsure?: boolean;
  /** Wrong only because of the word order. */
  order?: boolean;
}

const exact = (correct: boolean, expected: string): Feedback => ({ correct, accentsOff: false, expected });

const contexts = new WeakMap<Course, SerbianContext>();
export function serbianContext(course: Course): SerbianContext {
  let ctx = contexts.get(course);
  if (!ctx) {
    contexts.set(
      course,
      (ctx = {
        answers: course.answers,
        forms: course.forms,
        pos: (w) => wordIndex(course).at.get(w)?.pos || undefined,
        synonyms: (a, b) => {
          const { at } = wordIndex(course);
          const [x, y] = [at.get(a), at.get(b)];
          return !!x && !!y && x.family !== y.family && sameShape(x, y) && x.bare.some((m) => y.bare.includes(m));
        },
      }),
    );
  }
  return ctx;
}

/** The accepted answers and the course's other translations of the prompt; then the same with two verbs joined another way. */
export function rightSentences(course: Course, accepted: readonly string[], prompt: string): { known: string[]; more: string[] } {
  const known = [...new Set([...accepted, ...(prompt ? (course.translations.get(promptKey(prompt)) ?? []) : [])])];
  return { known, more: [...new Set(known.flatMap((k) => rephrase(k, prompt, course.forms)))].filter((s) => !known.includes(s)) };
}

/** A Serbian sentence, right in any of the ways a Serb could say it. */
function serbian(answer: string, accepted: readonly string[], prompt: string, course?: Course): Feedback {
  const r = checkAnswer(answer, accepted);
  if (r.correct || !course) return r;
  const { known, more } = rightSentences(course, accepted, prompt);
  const ctx = serbianContext(course);
  const m = matchSerbian(answer, [...known, ...more], prompt, ctx);
  if (m.verdict === 'right') return { correct: true, accentsOff: m.accentsOff, expected: accepted[0], another: true };
  if (m.verdict === 'unsure') return { ...r, unsure: true };
  return m.verdict === 'order' ? { ...r, order: true } : r;
}

/** `course` brings in the other right answers; without it only the exercise's own count. */
export function evaluate(ex: Exercise, typed: string, course?: Course): Feedback {
  // Cyrillic typing is fine, except where reading Cyrillic is the exercise.
  const answer = hasCyrillic(typed) && !JSON.stringify(ex).match(/[\u0400-\u052f]/) ? toLatin(typed) : typed;
  switch (ex.type) {
    case 'dialogue': {
      const right = [ex.correct, ...(ex.alsoCorrect ?? [])].map((i) => ex.options[i]);
      if (ex.buildWith) return serbian(answer, right, '', course);
      const hit = right.includes(answer);
      return exact(hit, hit ? answer : ex.options[ex.correct]);
    }
    case 'tiles':
    case 'type': {
      if (ex.direction === 'to-sr') return serbian(answer, ex.accepted, ex.prompt, course);
      const r = checkAnswer(answer, ex.accepted);
      return !r.correct && course && matchEnglish(answer, ex.accepted, course.answers) ? { ...r, correct: true, another: true } : r;
    }
    case 'listen':
      return ex.answer === 'pick' ? exact(answer === ex.text, ex.text) : checkAnswer(answer, [ex.text]);
    case 'fill': {
      const r = checkAnswer(answer, ex.accepted);
      const expected = fillGap(ex.text, r.expected);
      if (r.correct || ex.options || !course) return { ...r, expected };
      // The gap may be filled with another word that means the same: "sad" or "sada".
      const same = course.answers.same.some((g) => g.some((w) => checkAnswer(answer, [w]).correct) && ex.accepted.some((a) => g.some((w) => glossKey(w) === glossKey(a))));
      if (same) return { ...r, correct: true, another: true, expected };
      // Or with a form the English allows as well: "Kako ste?" for "Kako si?", "umorna" for "umoran".
      const whole = serbian(fillGap(ex.text, answer), ex.accepted.map((a) => fillGap(ex.text, a)), ex.translation, course);
      const mixed = mixesYou(fillGap(ex.text, answer), course.answers) && !mixesYou(fillGap(ex.text, ex.accepted[0]), course.answers);
      return whole.correct && !mixed ? { ...whole, expected } : { ...r, expected };
    }
    case 'aspect':
      return exact(answer === ex.options[ex.correct], fillGap(ex.text, ex.options[ex.correct]));
    case 'choice':
      return exact(answer === ex.options[ex.correct], ex.options[ex.correct]);
    case 'match':
    case 'conversation':
    case 'roleplay':
    case 'passage':
      throw new Error(`${ex.type} exercises report their own result`);
  }
}

/** True for types the lesson checks with the Check button. */
export const hasSingleAnswer = (ex: Exercise) => !['match', 'conversation', 'roleplay', 'passage'].includes(ex.type);
