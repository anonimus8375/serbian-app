// The Serbian text inside each exercise: what the learner reads, hears or produces.
// Used for word hints and new-word marking, spaced-repetition lookups, audio
// recording and the content validator.
import { GAP, type Exercise } from './schema.ts';

export interface SpokenLine {
  text: string;
  /** Character id when a person says it (picks the voice). */
  speaker?: string;
}

/** Fills the ___ gap with the given answer. */
export const fillGap = (text: string, answer: string) => text.replace(GAP, answer);

/** Words of a tile answer: punctuation dropped, split on spaces. */
export function tileWords(sentence: string): string[] {
  return sentence
    .replace(/[.,!?;:"„“”…]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Every Serbian line in an exercise, with its speaker where there is one. */
export function spokenLines(ex: Exercise): SpokenLine[] {
  switch (ex.type) {
    case 'conversation':
      return ex.lines.map((l) => ({ text: l.text, speaker: l.speaker }));
    case 'dialogue':
      return [{ text: ex.line, speaker: ex.speaker }, ...ex.options.map((text) => ({ text }))];
    case 'tiles':
      return (ex.direction === 'to-sr' ? [...ex.accepted, ...ex.distractors] : [ex.prompt]).map((text) => ({ text }));
    case 'type':
      return (ex.direction === 'to-sr' ? ex.accepted : [ex.prompt]).map((text) => ({ text }));
    case 'listen':
      return [ex.text, ...(ex.options ?? [])].map((text) => ({ text }));
    case 'match':
      return ex.pairs.map(([sr]) => ({ text: sr }));
    case 'fill':
      return [fillGap(ex.text, ex.accepted[0]), ...(ex.options ?? [])].map((text) => ({ text }));
    case 'aspect':
      return [fillGap(ex.text, ex.options[ex.correct]), ...ex.options].map((text) => ({ text }));
    case 'choice':
      return ex.optionsLang === 'sr' ? ex.options.map((text) => ({ text })) : [];
    case 'roleplay':
      return Object.values(ex.nodes).flatMap((n) => [
        { text: n.line, speaker: n.speaker },
        ...n.replies.map((r) => ({ text: r.text })),
      ]);
  }
}

export const serbianTexts = (ex: Exercise): string[] => spokenLines(ex).map((l) => l.text);

/**
 * The Serbian worth remembering in an exercise: what is said, asked for or right. Wrong
 * options and extra tiles are left out, so ruling out a word doesn't count as knowing it.
 */
export function taughtTexts(ex: Exercise): string[] {
  switch (ex.type) {
    case 'dialogue':
      return [ex.line, ...[ex.correct, ...(ex.alsoCorrect ?? [])].map((i) => ex.options[i])];
    case 'tiles':
      return ex.direction === 'to-sr' ? [ex.accepted[0]] : [ex.prompt];
    case 'type':
      return ex.direction === 'to-sr' ? [ex.accepted[0]] : [ex.prompt];
    case 'listen':
      return [ex.text];
    case 'fill':
      return [fillGap(ex.text, ex.accepted[0])];
    case 'aspect':
      return [fillGap(ex.text, ex.options[ex.correct])];
    case 'choice':
      return ex.optionsLang === 'sr' ? [ex.options[ex.correct]] : [];
    case 'roleplay':
      return Object.values(ex.nodes).flatMap((n) => [n.line, ...n.replies.filter((r) => !r.wrong).map((r) => r.text)]);
    default:
      return serbianTexts(ex);
  }
}
