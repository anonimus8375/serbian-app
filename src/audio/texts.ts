// Every Serbian text the app can speak, so scripts/make-audio.ts can record it.
import type { CyrillicModule } from '../content/cyrillic.ts';
import type { Course } from '../content/course.ts';
import { SOUNDS } from '../content/sounds.ts';
import { spokenLines } from '../content/texts.ts';
import type { NeuralVoice } from './clipKey.ts';

/** Played by Me → Device check. */
export const VOICE_SAMPLE = 'Zdravo! Kako si? Dobro sam, hvala.';

export interface SpokenText {
  text: string;
  voice: NeuralVoice;
}

/** In a longer text, if the learner wants a second voice: the men and the narrator. */
export const nicholasReads = (course: Course, speaker?: string): boolean => !speaker || course.characters[speaker]?.gender === 'm';

/** Every phrase with the voice it is recorded in: Sophie says everything, Nicholas can take his part in the longer texts. */
export function allSpokenTexts(course: Course, cyrillic?: CyrillicModule): SpokenText[] {
  const out: SpokenText[] = [{ text: VOICE_SAMPLE, voice: 'sophie' }];
  const plain = (text: string) => out.push({ text, voice: 'sophie' });
  for (const unit of course.units) {
    Object.keys(unit.glossary).forEach(plain);
    // The section story (checkpoint) counts too, not only the lessons.
    for (const lesson of [...unit.lessons, ...(unit.checkpoint ? [unit.checkpoint] : [])])
      for (const ex of lesson.exercises) for (const l of spokenLines(ex)) plain(l.text);
    for (const lesson of unit.lessons)
      for (const p of course.practice.get(lesson.id) ?? []) {
        plain(p.sr[0]);
        if (p.line) plain(p.line);
      }
    for (const card of unit.grammar) {
      for (const b of card.blocks) if (b.type === 'examples') b.items.forEach((i) => plain(i.sr));
    }
  }
  for (const p of course.passages.values()) {
    for (const l of p.lines) {
      plain(l.text);
      if (nicholasReads(course, l.speaker)) out.push({ text: l.text, voice: 'nicholas' });
    }
    p.dictation.forEach(plain);
    Object.keys(p.words).forEach(plain);
  }
  // Words that differ in one sound.
  for (const { pairs } of SOUNDS) for (const [a, , b] of pairs) plain(a), plain(b);
  // The Ćirilica module reads each text aloud after the answer.
  for (const lesson of cyrillic?.lessons ?? []) {
    lesson.letters.forEach((l) => plain(l.example));
    for (const i of lesson.items) if ('text' in i) plain(i.text);
  }
  return out;
}
