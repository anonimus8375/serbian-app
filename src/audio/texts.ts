// Every Serbian text the app can speak, so scripts/make-audio.ts can record it.
import type { CyrillicModule } from '../content/cyrillic.ts';
import type { Course } from '../content/course.ts';
import { lineWith } from '../content/passages.ts';
import { SOUNDS } from '../content/sounds.ts';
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
  // Longer texts: people in their own voice, a narrator in both, for the learner to choose.
  for (const p of course.passages.values()) {
    const voices = (speaker?: string): NeuralVoice[] => (speaker ? [course.characters[speaker]?.gender === 'f' ? 'sophie' : 'nicholas'] : ['nicholas', 'sophie']);
    for (const l of p.lines) for (const voice of voices(l.speaker)) out.push({ text: l.text, voice });
    for (const d of p.dictation) out.push({ text: d, voice: voices(lineWith(p, d)?.speaker)[0] });
    Object.keys(p.words).forEach(plain);
  }
  // Words that differ in one sound.
  for (const { pairs, voices } of SOUNDS) for (const [a, , b] of pairs) for (const voice of voices) out.push({ text: a, voice }, { text: b, voice });
  // The Ćirilica module reads each text aloud after the answer.
  for (const lesson of cyrillic?.lessons ?? []) {
    lesson.letters.forEach((l) => plain(l.example));
    for (const i of lesson.items) if ('text' in i) plain(i.text);
  }
  return out;
}
