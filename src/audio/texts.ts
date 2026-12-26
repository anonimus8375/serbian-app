// Every Serbian text the app can speak, so scripts/make-audio.ts can record it.
import type { CyrillicModule } from '../content/cyrillic.ts';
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

const WOMAN =
  /(?<!\p{L})(?:(?!kola )\p{L}+la|srećna|zabrinuta|sujeverna) (?:sam|bih)(?!\p{L})|(?<!\p{L})(?:sam|bih|nisam) (?:(?:ti|mu|se|bolje|tako) )?(?!kola|mala)\p{L}+la(?!\p{L})/iu;
/** "Izgubila sam…": a sentence that only a woman says about herself. */
export const womanSpeaks = (text: string) => WOMAN.test(text);

/** Every phrase with the voice it is recorded in. */
export function allSpokenTexts(course: Course, cyrillic?: CyrillicModule): SpokenText[] {
  const out: SpokenText[] = [
    { text: VOICE_SAMPLE, voice: 'nicholas' },
    { text: VOICE_SAMPLE, voice: 'sophie' },
  ];
  const plain = (text: string) => out.push({ text, voice: 'nicholas' });
  for (const unit of course.units) {
    Object.keys(unit.glossary).forEach(plain);
    // The section story (checkpoint) counts too, not only the lessons.
    for (const lesson of [...unit.lessons, ...(unit.checkpoint ? [unit.checkpoint] : [])]) {
      for (const ex of lesson.exercises) {
        for (const l of spokenLines(ex)) {
          const g = l.speaker ? course.characters[l.speaker]?.gender : undefined;
          out.push({ text: l.text, voice: g === 'f' ? 'sophie' : 'nicholas' });
        }
      }
    }
    for (const lesson of unit.lessons)
      for (const p of course.practice.get(lesson.id) ?? []) {
        out.push({ text: p.sr[0], voice: womanSpeaks(p.sr[0]) ? 'sophie' : 'nicholas' });
        if (p.line) out.push({ text: p.line, voice: p.speaker && course.characters[p.speaker]?.gender === 'f' ? 'sophie' : 'nicholas' });
      }
    for (const card of unit.grammar) {
      for (const b of card.blocks) if (b.type === 'examples') b.items.forEach((i) => plain(i.sr));
    }
  }
  // The Ćirilica module reads each text aloud after the answer.
  for (const lesson of cyrillic?.lessons ?? []) {
    lesson.letters.forEach((l) => plain(l.example));
    for (const i of lesson.items) if ('text' in i) plain(i.text);
  }
  return out;
}
