import type { Exercise } from '../content/schema.ts';

/** Props every exercise component gets from the session screen. */
export interface ExerciseProps<T extends Exercise['type']> {
  ex: Extract<Exercise, { type: T }>;
  /** True once the answer has been checked (single-answer types). */
  checked: boolean;
  /** The current answer, or null when there is none yet. */
  onAnswer: (answer: string | null) => void;
  /** Enter pressed in a text box. */
  onSubmit: () => void;
  /** Interactive types (match, conversation, roleplay) report the result themselves. */
  onComplete: (correct: boolean, missed?: string[]) => void;
  /** Who says it, whatever voice the learner chose. */
  voice?: 'f' | 'm';
  /** The hint was opened before answering. */
  onHint?: () => void;
}
