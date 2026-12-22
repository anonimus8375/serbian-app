import { describe, expect, it } from 'vitest';
import { loadCyrillicFromDisk } from './load-course.ts';
import { CyrillicModule, validateCyrillic } from '../src/content/cyrillic.ts';
import { AZBUKA, handwritten, hasCyrillic, lettersOf } from '../src/engine/cyrillic.ts';
import { cyrillicSession } from '../src/engine/cyrillicSession.ts';
import { evaluate, hasSingleAnswer } from '../src/engine/evaluate.ts';
import { seeded } from '../src/engine/random.ts';

const module = loadCyrillicFromDisk();

describe('letters', () => {
  it('knows all 30, and reads lj, nj and dž as one', () => {
    expect(new Set(AZBUKA).size).toBe(30);
    expect(lettersOf('Njegov džep, ljubav')).toEqual('nj e g o v dž e p lj u b a v'.split(' '));
  });

  it('changes only the four small letters that look different by hand', () => {
    expect(handwritten('Град')).toBe('Граɡ');
    expect(handwritten('кава')).toBe('кава');
  });
});

describe('the Ćirilica module', () => {
  it.each(module.lessons.map((l) => [l.id, l] as const))('%s: every exercise can be answered', (_, lesson) => {
    const session = cyrillicSession(module, lesson, seeded(1));
    expect(session.steps).toHaveLength(lesson.items.length);
    session.steps.forEach((s) => {
      const { ex } = s;
      if (ex.type === 'match') {
        expect(ex.pairs.every(([sr]) => hasCyrillic(sr))).toBe(true);
        expect(new Set(ex.pairs.map(([sr]) => sr)).size).toBe(ex.pairs.length);
        return;
      }
      expect(hasSingleAnswer(ex)).toBe(true);
      if (ex.type === 'choice') {
        expect(hasCyrillic(ex.question)).toBe(true);
        expect(ex.options.filter((o) => evaluate(ex, o).correct)).toHaveLength(1);
      }
      if (ex.type === 'type') {
        expect(hasCyrillic(ex.prompt)).toBe(true);
        expect(evaluate(ex, s.cyrillic!.reading!).correct).toBe(true);
      }
    });
  });

  it('refuses untaught words, and letters used too early', () => {
    const bad = CyrillicModule.parse(structuredClone(module));
    bad.lessons[0].items[0] = { type: 'type', text: 'žaba kvrc' };
    const errors = validateCyrillic(bad, new Set(['žaba']));
    expect(errors.some((e) => e.includes('letters not taught yet') && e.includes('ž'))).toBe(true);
    expect(errors.some((e) => e.includes('"kvrc" is not taught'))).toBe(true);
  });
});
