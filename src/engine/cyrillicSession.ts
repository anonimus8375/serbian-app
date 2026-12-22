// Turns a lesson of the Ćirilica module into a session of ordinary exercises, with the
// Serbian texts shown in Cyrillic.
import type { CyrillicLesson, CyrillicModule } from '../content/cyrillic.ts';
import type { Exercise, GrammarCard } from '../content/schema.ts';
import { handwritten, toCyrillic } from './cyrillic.ts';
import { shuffle, type Rng } from './random.ts';
import type { Session, SessionStep } from './session.ts';

/** "Ж ж": both sizes of a letter. */
export function letterPair(letter: string): string {
  const small = toCyrillic(letter);
  return `${small.toUpperCase()} ${small}`;
}

function introCard(module: CyrillicModule, lesson: CyrillicLesson): GrammarCard {
  const blocks: GrammarCard['blocks'] = lesson.intro.map((text) => ({ type: 'text', text }));
  if (lesson.letters.length) {
    blocks.push({
      type: 'table',
      head: ['Letter', 'Reads', 'As in', ''],
      rows: lesson.letters.map(({ letter, example }) => [letterPair(letter), letter, toCyrillic(example), example]),
    });
  }
  if (lesson.handwritten) {
    blocks.push({
      type: 'table',
      head: ['Printed', 'By hand', 'Reads'],
      rows: ['г', 'д', 'и', 'п', 'т'].map((c, i) => [c, `*${handwritten(c)}*`, ['g', 'd', 'i', 'p', 't'][i]]),
    });
  }
  if (lesson.tip) blocks.push({ type: 'tip', text: lesson.tip });
  return { id: lesson.id, title: lesson.title, summary: lesson.summary, reviewed: module.reviewed, blocks };
}

export function cyrillicSession(module: CyrillicModule, lesson: CyrillicLesson, rng: Rng = Math.random): Session {
  const hand = !!lesson.handwritten;
  const show = (text: string) => (hand ? handwritten(toCyrillic(text)) : toCyrillic(text));

  const steps = lesson.items.map((item, i): SessionStep => {
    const base = { id: `e${i + 1}`, reviewed: module.reviewed };
    const make = (ex: Exercise, reading?: string): SessionStep => ({
      key: `${lesson.id}/${ex.id}`,
      ex,
      lessonId: lesson.id,
      unitId: lesson.id,
      targets: [],
      cyrillic: { reading, handwritten: hand },
    });
    switch (item.type) {
      case 'read': {
        const options = shuffle([item.text, ...item.wrong], rng);
        const correct = options.indexOf(item.text);
        const ex: Exercise = { ...base, type: 'choice', instruction: 'How do you read it?', question: show(item.text), optionsLang: 'sr', options, correct, note: item.note };
        return make(ex, item.text);
      }
      case 'type':
        return make(
          { ...base, type: 'type', direction: 'to-sr', instruction: 'Type it in Latin letters', prompt: show(item.text), accepted: [item.text], note: item.note },
          item.text,
        );
      case 'sign': {
        const options = shuffle(item.answers, rng);
        const correct = options.indexOf(item.answers[0]);
        return make({ ...base, type: 'choice', instruction: item.question, question: show(item.text), optionsLang: 'en', options, correct, note: item.note }, item.text);
      }
      case 'letters':
        return make({ ...base, type: 'match', instruction: 'Match the letters', pairs: item.letters.map((l) => [letterPair(l), l]) });
      case 'words':
        return make({ ...base, type: 'match', instruction: 'Match the words', pairs: item.pairs.map(([sr, en]) => [show(sr), en]) });
    }
  });
  return { kind: 'cyrillic', title: lesson.title, steps, cyrillicId: lesson.id, intro: introCard(module, lesson) };
}
