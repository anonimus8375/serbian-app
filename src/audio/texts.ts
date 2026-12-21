// Every Serbian text the app can speak, so scripts/make-audio.ts can record it.
import type { Course } from '../content/course.ts';
import { spokenLines } from '../content/texts.ts';
import type { NeuralVoice } from './clipKey.ts';

/** Played by Me → Device check. */
export const VOICE_SAMPLE = 'Zdravo! Kako si? Dobro sam, hvala.';

export interface SpokenText {
  text: string;
  /** The voice that says it: the speaker's, or Nicholas (the learner's choice). */
  voice: NeuralVoice;
}

/** Every phrase with the voice it is recorded in. */
export function allSpokenTexts(course: Course): SpokenText[] {
  const out: SpokenText[] = [
    { text: VOICE_SAMPLE, voice: 'nicholas' },
    { text: VOICE_SAMPLE, voice: 'sophie' },
  ];
  const plain = (text: string) => out.push({ text, voice: 'nicholas' });
  for (const unit of course.units) {
    Object.keys(unit.glossary).forEach(plain);
    for (const lesson of unit.lessons) {
      for (const ex of lesson.exercises) {
        for (const l of spokenLines(ex)) {
          const g = l.speaker ? course.characters[l.speaker]?.gender : undefined;
          out.push({ text: l.text, voice: g === 'f' ? 'sophie' : 'nicholas' });
        }
      }
    }
    for (const card of unit.grammar) {
      for (const b of card.blocks) if (b.type === 'examples') b.items.forEach((i) => plain(i.sr));
    }
  }
  return out;
}
