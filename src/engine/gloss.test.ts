import { describe, expect, it } from 'vitest';
import { glossKey, keysIn, segment } from './gloss.ts';

const dict = new Set(['zdravo', 'ja sam', 'sam', 'kako', 'kako se zoveš', 'dobro', 'dobro sam', 'hvala', "i'm"]);
const has = (k: string) => dict.has(k);

describe('segment', () => {
  it('matches the longest chunk and keeps the rest as plain text', () => {
    expect(segment('Zdravo! Ja sam Ana. Kako se zoveš?', has)).toEqual([
      { text: 'Zdravo', key: 'zdravo' },
      { text: '! ' },
      { text: 'Ja sam', key: 'ja sam' },
      { text: ' Ana. ' },
      { text: 'Kako se zoveš', key: 'kako se zoveš' },
      { text: '?' },
    ]);
  });

  it('never joins words across punctuation', () => {
    expect(segment('Dobro, sam', has)).toEqual([
      { text: 'Dobro', key: 'dobro' },
      { text: ', ' },
      { text: 'sam', key: 'sam' },
    ]);
  });

  it('handles diacritics and apostrophes', () => {
    expect(glossKey('I’m')).toBe("i'm");
    expect(segment('I’m fine', has)[0]).toEqual({ text: 'I’m', key: "i'm" });
  });

  it('returns the whole text as one plain piece when nothing matches', () => {
    expect(segment('Luka i Ana.', has)).toEqual([{ text: 'Luka i Ana.' }]);
  });

  it('keeps the text intact when pieces are joined back', () => {
    const text = 'Zdravo! Dobro sam, hvala. A ti?';
    expect(
      segment(text, has)
        .map((s) => s.text)
        .join(''),
    ).toBe(text);
  });
});

describe('keysIn', () => {
  it('lists glossary keys once, in order', () => {
    expect(keysIn('Dobro sam, hvala. Hvala!', has)).toEqual(['dobro sam', 'hvala']);
  });
});
