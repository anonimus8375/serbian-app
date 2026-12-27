import { describe, expect, it } from 'vitest';
import { sentenceTimes } from './sentence-times.ts';

describe('times of the sentences in a clip', () => {
  it('come from the first and the last word of each', () => {
    expect(sentenceTimes(['Видиш је?', 'То сам ја.'], [['Видиш', 0.1, 0.4], ['је', 0.4, 0.6], ['То', 1.1, 1.3], ['сам', 1.3, 1.5], ['ја', 1.5, 1.82]])).toEqual([[10, 60], [110, 182]]);
  });

  it('do not need every word: a number may be read out', () => {
    expect(sentenceTimes(['Има 57 година.', 'Добро!'], [['Има', 0.1, 0.4], ['педесет', 0.5, 0.9], ['година', 1, 1.4], ['Добро', 2, 2.4]])).toEqual([[10, 140], [200, 240]]);
  });

  it('survive a word of absurd length', () => {
    expect(sentenceTimes(['Да.', 'М.'], [['Да', 0.1, 0.4], ['М', 1, 89490]])).toEqual([[10, 40], [100, 120]]);
  });

  it('are refused if a sentence was not heard', () => {
    expect(sentenceTimes(['Да.', 'Не.'], [['Да', 0.1, 0.4]])).toContain('no time for “Не.”');
  });
});
