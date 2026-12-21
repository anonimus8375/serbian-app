import { describe, expect, it } from 'vitest';
import { toCyrillic } from './cyrillic.ts';

describe('toCyrillic', () => {
  it('converts letters and keeps punctuation and case', () => {
    expect(toCyrillic('Zdravo! Kako si?')).toBe('Здраво! Како си?');
    expect(toCyrillic('Ćao, laku noć.')).toBe('Ћао, лаку ноћ.');
  });

  it('treats lj, nj and dž as one letter', () => {
    expect(toCyrillic('ljubav njen džem Ljubljana')).toBe('љубав њен џем Љубљана');
  });

  it('keeps the two sounds apart where a prefix meets the root', () => {
    expect(toCyrillic('nadživeti injekcija')).toBe('надживети инјекција');
  });

  it('leaves letters with no Cyrillic form alone', () => {
    expect(toCyrillic('Wi-Fi')).toBe('Wи-Фи');
  });
});
