// Shared by rounds.test.ts and translations.test.ts, two files so that they run side by side.
import type { Exercise } from '../src/content/schema.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import type { SessionStep } from '../src/engine/session.ts';
import type { Progress } from '../src/progress/progress.ts';

export const D = '2026-12-22';

/** What is wrong with a step: the right answer refused, options or pairs that repeat, a broken gap. */
export function problems(s: SessionStep): string[] {
  const { ex } = s;
  const out: string[] = [];
  if (s.meet) return out; // cards to read, nothing to answer
  const answer = right(ex);
  if (answer !== null && !evaluate(ex, answer).correct) out.push(`"${answer}" rejected`);
  if (ex.type === 'choice') {
    if (new Set(ex.options).size !== ex.options.length) out.push('duplicate options');
    if (s.recall && ex.options.length < 3) out.push('too few options');
  }
  if (ex.type === 'match') {
    if (new Set(ex.pairs.map((p) => p[0])).size !== ex.pairs.length || new Set(ex.pairs.map((p) => p[1])).size !== ex.pairs.length) out.push('ambiguous pairs');
  }
  if (ex.type === 'fill' && (ex.text.match(/___/g)?.length !== 1 || !ex.translation)) out.push('bad gap');
  return out;
}

function right(ex: Exercise): string | null {
  switch (ex.type) {
    case 'dialogue':
    case 'aspect':
    case 'choice':
      return ex.options[ex.correct];
    case 'tiles':
    case 'type':
    case 'fill':
      return ex.accepted[0];
    case 'listen':
      return ex.text;
    default:
      return null;
  }
}

/** Progress of somebody who has done every lesson up to this one, `times` rounds of it. */
export function progressAt(lessonId: string, times: number, base: Progress): Progress {
  return { ...base, lessons: { ...base.lessons, [lessonId]: { first: D, last: D, times, best: 100 } } };
}
