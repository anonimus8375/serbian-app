// Longer texts as sessions: listen first, answer by ear, then read, answer the rest, and
// write a sentence or two from dictation. They are extra: nothing on the path waits for them.
import type { Course } from '../content/course.ts';
import { lineWith, passageId } from '../content/passages.ts';
import type { Exercise, PassageEx } from '../content/schema.ts';
import type { Progress } from '../progress/progress.ts';
import { shuffle, type Rng } from './random.ts';
import type { Session, SessionStep } from './session.ts';

/** A text uses words of its whole unit, so it opens when the unit is done. */
export const passageOpen = (progress: Progress, unitId: string): boolean => !!progress.units[unitId];
export const passageDone = (progress: Progress, unitId: string): boolean => !!progress.lessons[passageId(unitId)];

/** The first open text not done yet. */
export const nextPassage = (course: Course, progress: Progress): string | undefined =>
  [...course.passages.keys()].find((u) => passageOpen(progress, u) && !passageDone(progress, u));

export const wordCount = (p: PassageEx): number => p.lines.reduce((n, l) => n + l.text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length, 0);

export function passageSession(course: Course, unitId: string, rng: Rng = Math.random): Session {
  const text = course.passages.get(unitId)!;
  const step = (name: string, ex: Exercise, show: 'player' | 'text' | 'nothing', voice?: 'f' | 'm'): SessionStep => ({
    key: `${text.id}/${name}`,
    ex,
    lessonId: text.id,
    unitId,
    // Extra practice: it leaves the plan of the reviews alone.
    targets: [],
    passage: { text, show },
    ...(voice && { voice }),
  });
  const questions = text.questions.map((q, i) => {
    const options = shuffle(q.options, rng);
    const ex: Exercise = { id: `q${i + 1}`, type: 'choice', reviewed: text.reviewed, question: q.question, optionsLang: text.lang, options, correct: options.indexOf(q.options[0]), note: q.why, ...(q.ear && { instruction: 'By ear: what did you understand?' }) };
    return step(ex.id, ex, q.ear ? 'player' : 'text');
  });
  const ears = text.questions.filter((q) => q.ear).length;
  const dictation = text.dictation.map((d, i) => {
    const speaker = lineWith(text, d)?.speaker;
    const ex: Exercise = { id: `d${i + 1}`, type: 'listen', reviewed: text.reviewed, instruction: 'Write the sentence you hear', text: d, translation: '', answer: 'type' };
    return step(ex.id, ex, 'nothing', speaker ? course.characters[speaker]?.gender : 'm');
  });
  return {
    kind: 'text',
    title: text.title,
    textId: text.id,
    steps: [step('listen', text, 'player'), ...questions.slice(0, ears), step('read', text, 'text'), ...questions.slice(ears), ...dictation],
  };
}
