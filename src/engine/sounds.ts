// Training the ear on words that differ in one sound: "naš" or "nas"?
import { SOUNDS } from '../content/sounds.ts';
import type { Exercise } from '../content/schema.ts';
import { shuffle, type Rng } from './random.ts';
import type { Session, SessionStep } from './session.ts';

/** Questions in one go. */
const SOUND_QUESTIONS = 12;
/** At least this many of each group, as far as it goes: no session without č and ć. */
const EACH = 2;

export function soundsSession(rng: Rng = Math.random): Session {
  const groups = SOUNDS.map((g) => shuffle(g.pairs, rng).map((pair) => ({ g, pair })));
  const sure = groups.flatMap((g) => g.slice(0, EACH));
  const rest = shuffle(groups.flatMap((g) => g.slice(EACH)), rng);
  const steps = shuffle([...sure, ...rest].slice(0, SOUND_QUESTIONS), rng).map(({ g, pair: [a, aEn, b, bEn] }, n): SessionStep => {
    const text = rng() < 0.5 ? a : b;
    const voice = g.voices[Math.floor(rng() * g.voices.length)];
    const ex: Exercise = { id: `${g.id}-${a}-${b}`, type: 'listen', reviewed: true, instruction: 'Which word do you hear?', text, translation: '', answer: 'pick', options: [a, b], note: `**${a}** ${aEn} · **${b}** ${bEn}. ${g.tip}` };
    return { key: `sounds/${ex.id}/${n}`, ex, unitId: 'a1-01', targets: [], voice: voice === 'sophie' ? 'f' : 'm' };
  });
  return { kind: 'sounds', title: 'Similar sounds', steps };
}
