// Every Serbian text the app can speak, so scripts/make-audio.ts can record it.
import type { Course } from '../content/course.ts';
import { serbianTexts } from '../content/texts.ts';

/** Played by Me → Device check. */
export const VOICE_SAMPLE = 'Zdravo! Kako si? Dobro sam, hvala.';

export function allSpokenTexts(course: Course): string[] {
  const texts = [VOICE_SAMPLE];
  for (const unit of course.units) {
    texts.push(...Object.keys(unit.glossary));
    for (const lesson of unit.lessons) for (const ex of lesson.exercises) texts.push(...serbianTexts(ex));
    for (const card of unit.grammar) {
      for (const b of card.blocks) if (b.type === 'examples') texts.push(...b.items.map((i) => i.sr));
    }
  }
  return texts;
}
