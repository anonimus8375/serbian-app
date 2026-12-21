// Every Serbian text the app can speak, so scripts/make-audio.ts can record it.
// Phase 3 adds the real content (content/units/*.json) here.

import { BITI, bitiPhrase } from '../demo/grammar.ts';
import { SAMPLE_GLOSSARY_SR, SAMPLE_LESSON, type DemoExercise } from '../demo/sample.ts';

/** Played by Me → Device check. */
export const VOICE_SAMPLE = 'Zdravo! Kako si? Dobro sam, hvala.';

/** The Serbian strings in one exercise (lines, answer options, tiles, answers). */
export function serbianTexts(ex: DemoExercise): string[] {
  if (ex.type === 'dialogue') return [ex.line, ...ex.options];
  if (ex.type === 'tiles') return [...ex.tiles, ...ex.accepted];
  return ex.accepted;
}

export function allSpokenTexts(): string[] {
  return [
    VOICE_SAMPLE,
    ...SAMPLE_LESSON.flatMap(serbianTexts),
    ...Object.keys(SAMPLE_GLOSSARY_SR),
    ...BITI.flatMap(([who, yes, no]) => [bitiPhrase(who, yes), bitiPhrase(who, no)]),
  ];
}
