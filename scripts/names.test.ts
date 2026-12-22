// Names keep their capitals wherever a word stands by itself.
import { describe, expect, it } from 'vitest';
import names from '../content/names.json' with { type: 'json' };
import { written } from '../src/content/names.ts';
import { tileWords } from '../src/content/texts.ts';
import { glossKey } from '../src/engine/gloss.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const exercises = course.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((ex) => ({ ex, at: `${l.id} ${ex.id}` }))));

describe('names', () => {
  it('writes names with a capital, also inside phrases, and leaves other words alone', () => {
    expect(['beograd', 'iz beograda', 'crna gora', 'grad', 'luk'].map(written)).toEqual(['Beograd', 'iz Beograda', 'Crna Gora', 'grad', 'luk']);
  });

  it('lists only words the course teaches', () => {
    const taught = new Set([...course.glossary.keys()].flatMap((k) => [k, ...k.split(' ')]));
    expect(names.filter((n) => !taught.has(glossKey(n)))).toEqual([]);
  });

  it('matching pairs and extra tiles never show a name in lowercase', () => {
    const wrong = exercises.flatMap(({ ex, at }) => {
      const words = ex.type === 'match' ? ex.pairs.map((p) => p[0]) : ex.type === 'tiles' && ex.direction === 'to-sr' ? ex.distractors.flatMap(tileWords) : [];
      return words.filter((w) => written(w) !== w).map((w) => `${at}: ${w}`);
    });
    expect(wrong).toEqual([]);
  });
});
