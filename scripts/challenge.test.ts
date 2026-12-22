// Difficulty over the whole course: wrong answers are plausible but really wrong, and nothing
// gives the right one away.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { tileWords } from '../src/content/texts.ts';
import { answerTiles, sharpen } from '../src/engine/challenge.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { glossKey } from '../src/engine/gloss.ts';
import { LOOSE_SR, wordIndex } from '../src/engine/nearmiss.ts';
import { seeded } from '../src/engine/random.ts';
import { wordExercise } from '../src/engine/rounds.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();

const all = course.units.flatMap((unit) => {
  const exercises = [...unit.lessons.flatMap((l) => l.exercises.map((ex) => ({ id: l.id, ex }))), ...(unit.checkpoint?.exercises ?? []).map((ex) => ({ id: `${unit.id} checkpoint`, ex }))];
  const sentences = exercises.flatMap(({ ex }) => (ex.type === 'listen' ? [ex.text] : []));
  return exercises.map(({ id, ex }, n) => ({ id, unit, ex, sharp: sharpen(ex, { course, unit: unit.id, rng: seeded(n + unit.id.length), known: () => true, sentences }) }));
});
const of = <T extends Exercise['type']>(type: T) =>
  all.filter((e) => e.ex.type === type).map((e) => ({ ...e, ex: e.ex as Extract<Exercise, { type: T }>, sharp: e.sharp as Extract<Exercise, { type: T }> }));

const plain = (text: string) => text.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();

/** Every translation the course itself gives, both ways. */
const translations = new Map<string, Set<string>>();
const note = (a: string, b: string) => translations.set(plain(a), (translations.get(plain(a)) ?? new Set()).add(plain(b)));
for (const { ex } of all) {
  if (ex.type === 'tiles' || ex.type === 'type') ex.accepted.forEach((a) => note(ex.prompt, a));
  if (ex.type === 'tiles' || ex.type === 'type') ex.accepted.forEach((a) => note(a, ex.prompt));
  if (ex.type === 'listen') [[ex.text, ex.translation], [ex.translation, ex.text]].forEach(([a, b]) => note(a, b));
}

describe('wrong answers', () => {
  it('the right answer of every exercise stays right, and stays there once', () => {
    const bad: string[] = [];
    for (const { id, ex, sharp } of all) {
      if (sharp.type === 'dialogue' || sharp.type === 'aspect' || sharp.type === 'choice') {
        const right = ex.type === sharp.type ? ex.options[ex.correct] : '';
        if (sharp.options[sharp.correct] !== right || !evaluate(sharp, right).correct) bad.push(`${id}: ${right}`);
        if (new Set(sharp.options.map(glossKey)).size !== sharp.options.length && new Set(sharp.options).size !== sharp.options.length) bad.push(`${id}: twice ${sharp.options.join(' | ')}`);
      }
      if (sharp.type === 'listen' && sharp.answer === 'pick' && (sharp.options!.filter((o) => o === sharp.text).length !== 1 || new Set(sharp.options).size !== sharp.options!.length)) bad.push(`${id}: ${sharp.options!.join(' | ')}`);
      if (sharp.type === 'fill' && sharp.options && (sharp.options.filter((o) => sharp.accepted.includes(o)).length < 1 || new Set(sharp.options.map(glossKey)).size !== sharp.options.length)) bad.push(`${id}: ${sharp.options.join(' | ')}`);
    }
    expect(bad).toEqual([]);
  });

  it('no wrong option is accepted', () => {
    const bad: string[] = [];
    for (const { id, sharp } of all) {
      if (!('options' in sharp) || !sharp.options || (sharp.type === 'listen' && sharp.answer !== 'pick')) continue;
      const right = sharp.type === 'dialogue' ? [sharp.correct, ...(sharp.alsoCorrect ?? [])].map((i) => sharp.options[i]) : 'correct' in sharp ? [sharp.options[sharp.correct]] : sharp.type === 'listen' ? [sharp.text] : sharp.accepted;
      for (const o of sharp.options) if (!right.includes(o) && evaluate(sharp, o).correct) bad.push(`${id}: ${o}`);
    }
    expect(bad).toEqual([]);
  });

  it('no extra tile makes a second right sentence', () => {
    const bad: string[] = [];
    for (const { id, ex, sharp } of of('tiles')) {
      const right = new Set([...(translations.get(plain(ex.prompt)) ?? []), ...ex.accepted.map(plain)]);
      const words = plain(ex.accepted[0]).split(' ');
      for (const extra of sharp.distractors) {
        const e = plain(extra);
        if (words.includes(e)) bad.push(`${id}: ${extra} is in the answer "${ex.accepted[0]}"`);
        for (let i = 0; i <= words.length; i++) {
          const swapped = [...words.slice(0, i), e, ...words.slice(i + 1)].join(' ');
          const added = [...words.slice(0, i), e, ...words.slice(i)].join(' ');
          if (right.has(added) || (i < words.length && right.has(swapped))) bad.push(`${id}: "${ex.prompt}" + ${extra}`);
        }
        // "svoje" for "svoj" is a wrong form; a loose word of its own would fit in anywhere.
        const family = (w: string) => wordIndex(course).at.get(glossKey(w))?.family;
        if (ex.direction === 'to-sr' && LOOSE_SR.has(glossKey(extra)) && !words.some((w) => family(w) === family(extra))) bad.push(`${id}: loose word ${extra}`);
      }
      if (new Set(sharp.distractors.map(plain)).size !== sharp.distractors.length) bad.push(`${id}: twice in ${sharp.distractors.join(', ')}`);
    }
    expect(bad).toEqual([]);
  });

  it('there are enough extra tiles, and they fit on a phone', () => {
    const tiles = of('tiles');
    const none = tiles.filter((t) => t.sharp.distractors.length < 2).map((t) => `${t.id}: ${t.ex.prompt}`);
    expect(none).toEqual([]);
    const few = tiles.filter((t) => t.sharp.distractors.length < 3 && tileWords(t.ex.accepted[0]).length < 12);
    expect(few.length / tiles.length).toBeLessThan(0.05);
    const most = Math.max(...tiles.map((t) => (tileWords(t.ex.accepted[0]).length > 13 ? 0 : tileWords(t.ex.accepted[0]).length + t.sharp.distractors.length)));
    expect(most).toBeLessThanOrEqual(16);
  });

  it('no capital letter shows the first tile', () => {
    // A capital at the start is fine if the word has one in the middle of sentences too.
    const lower = new Set(of('tiles').flatMap(({ ex }) => answerTiles(course, ex.accepted[0], ex.direction === 'to-sr' ? 'sr' : 'en').slice(1)));
    const capitals = new Map<string, number>();
    for (const { ex } of of('tiles')) {
      const [first] = answerTiles(course, ex.accepted[0], ex.direction === 'to-sr' ? 'sr' : 'en');
      if (first !== 'I' && /^\p{Lu}/u.test(first) && lower.has(first.toLowerCase())) capitals.set(first, (capitals.get(first) ?? 0) + 1);
    }
    expect([...capitals.keys()]).toEqual([]);
  });

  it('listening has three options in A1 and four later', () => {
    const picks = of('listen').filter((e) => e.sharp.answer === 'pick');
    const short = picks.filter((e) => e.sharp.options!.length < (e.unit.level === 'a1' ? 3 : 4)).map((e) => `${e.id}: ${e.sharp.options!.join(' | ')}`);
    expect(short).toEqual([]);
  });

  it('the right answer to a story question is not simply the longest', () => {
    const long = of('choice')
      .filter(({ ex }) => ex.optionsLang === 'en')
      .filter(({ ex }) => {
        const right = ex.options[ex.correct].length;
        const others = Math.max(...ex.options.filter((_, i) => i !== ex.correct).map((o) => o.length));
        return right > others * 1.25 && right - others >= 4;
      });
    expect(long.map((e) => `${e.id}: ${e.ex.question}`).slice(0, 20).length).toBeLessThanOrEqual(5);
  });

  it('every question about a single word has four different options', () => {
    const bad: string[] = [];
    let n = 0;
    for (const key of course.glossary.keys()) {
      const ex = wordExercise(course, key, n++ % 2 ? 'meaning' : 'pick', 0, seeded(n));
      if (ex.type !== 'choice' || ex.options.length < 4 || new Set(ex.options).size < 4) bad.push(key);
    }
    expect(bad).toEqual([]);
  });
});
