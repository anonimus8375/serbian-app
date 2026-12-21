// Checks an answer for every exercise type that has a single answer. Matching,
// conversations and roleplays are interactive: their components report the result.
import { fillGap } from '../content/texts.ts';
import type { Exercise } from '../content/schema.ts';
import { checkAnswer, normalize } from './answer.ts';

export interface Feedback {
  correct: boolean;
  /** Right, but typed without the proper č ć š ž đ. */
  accentsOff: boolean;
  /** The right answer to show (a full sentence where possible). */
  expected: string;
}

const exact = (correct: boolean, expected: string): Feedback => ({ correct, accentsOff: false, expected });

export function evaluate(ex: Exercise, answer: string): Feedback {
  switch (ex.type) {
    case 'dialogue': {
      const right = [ex.correct, ...(ex.alsoCorrect ?? [])].map((i) => ex.options[i]);
      if (ex.buildWith) {
        const r = checkAnswer(answer, right);
        return { ...r, expected: r.correct ? r.expected : ex.options[ex.correct] };
      }
      const hit = right.includes(answer);
      return exact(hit, hit ? answer : ex.options[ex.correct]);
    }
    case 'tiles':
    case 'type':
      return checkAnswer(answer, ex.accepted);
    case 'listen':
      return ex.answer === 'pick' ? exact(answer === ex.text, ex.text) : checkAnswer(answer, [ex.text]);
    case 'fill': {
      const r = checkAnswer(answer, ex.accepted);
      return { ...r, expected: fillGap(ex.text, r.expected) };
    }
    case 'aspect':
      return exact(answer === ex.options[ex.correct], fillGap(ex.text, ex.options[ex.correct]));
    case 'choice':
      return exact(answer === ex.options[ex.correct], ex.options[ex.correct]);
    case 'match':
    case 'conversation':
    case 'roleplay':
      throw new Error(`${ex.type} exercises report their own result`);
  }
}

/** True for types the lesson checks with the Check button. */
export const hasSingleAnswer = (ex: Exercise) => !['match', 'conversation', 'roleplay'].includes(ex.type);

/** Same text, ignoring case and punctuation (for tile answers). */
export const sameText = (a: string, b: string) => normalize(a) === normalize(b);
