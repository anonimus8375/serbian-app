// The Serbian text inside each exercise: what the learner reads, hears or produces.
// Used for word hints and new-word marking, spaced-repetition lookups, audio
// recording and the content validator.
import { GAP, type Exercise, type Unit } from './schema.ts';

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

/**
 * The Serbian a question starts from, and what is asked about it in English, if anything:
 * "*Gde je Una?*" or "*Pola osam* What time is it?". A question all in English has no `sr`.
 */
export function questionParts(question: string): { sr?: string; en: string } {
  const m = /^\*([^*]+)\*\s*(.*)$/.exec(question);
  return m ? { sr: m[1], en: m[2] } : { en: question };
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
      return [...(questionParts(ex.question).sr ? [questionParts(ex.question).sr!] : []), ...(ex.optionsLang === 'sr' ? ex.options : [])].map((text) => ({ text }));
    case 'roleplay':
      return Object.values(ex.nodes).flatMap((n) => [
        { text: n.line, speaker: n.speaker },
        ...n.replies.map((r) => ({ text: r.text })),
      ]);
    case 'passage':
      return ex.lines.map((l) => ({ text: l.text, speaker: l.speaker }));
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
      return [...(questionParts(ex.question).sr ? [questionParts(ex.question).sr!] : []), ...(ex.optionsLang === 'sr' ? [ex.options[ex.correct]] : [])];
    case 'roleplay':
      return Object.values(ex.nodes).flatMap((n) => [n.line, ...n.replies.filter((r) => !r.wrong).map((r) => r.text)]);
    default:
      return serbianTexts(ex);
  }
}

/** Two prompts that ask the same: "I told you!" and "I told you." */
export const promptKey = (prompt: string) => prompt.toLowerCase().replace(/’/g, "'").replace(/[.!…]+$/, '').trim();

/** Every English sentence to be put into Serbian (see promptKey), with the answers the lessons give. */
export function promptsToSerbian(units: readonly Unit[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const u of units)
    for (const ex of [...u.lessons.flatMap((l) => l.exercises), ...(u.checkpoint?.exercises ?? [])])
      if ((ex.type === 'type' || ex.type === 'tiles') && ex.direction === 'to-sr') out.set(promptKey(ex.prompt), [...new Set([...(out.get(promptKey(ex.prompt)) ?? []), ...ex.accepted])]);
  return out;
}

/** A whole Serbian sentence with its meaning, if the exercise has one. */
export function sentenceWithMeaning(ex: Exercise): [string, string] | undefined {
  if (ex.type === 'listen') return ex.translation ? [ex.text, ex.translation] : undefined;
  if (ex.type === 'tiles' || ex.type === 'type') return ex.direction === 'to-sr' ? [ex.accepted[0], ex.prompt] : [ex.prompt, ex.accepted[0]];
  if (ex.type === 'fill') return [fillGap(ex.text, ex.accepted[0]), ex.translation];
  return undefined;
}
