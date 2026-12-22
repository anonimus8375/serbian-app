import { describe, expect, it } from 'vitest';
import { checkAnswer, foldDiacritics, normalize } from './answer.ts';

describe('normalize', () => {
  it('ignores case, punctuation and extra spaces', () => {
    expect(normalize('  Dobro sam,   hvala! ')).toBe('dobro sam hvala');
    expect(normalize('„Kako si?“')).toBe('kako si');
  });

  it('joins a word around its apostrophe', () => {
    expect(normalize("I don't know")).toBe('i dont know');
    expect(normalize('Šta’š?')).toBe('štaš');
    expect(checkAnswer('dont touch that', ["Don't touch that!"]).correct).toBe(true);
    expect(normalize("Je l' tako?")).toBe('je l tako');
  });

  it('keeps diacritics', () => {
    expect(normalize('Laku NOĆ')).toBe('laku noć');
  });
});

describe('foldDiacritics', () => {
  it('maps every Serbian letter with a diacritic', () => {
    expect(foldDiacritics('čćšžđ')).toBe('ccszdj');
    expect(foldDiacritics('džem')).toBe('dzem');
  });
});

describe('checkAnswer', () => {
  it('accepts an exact answer', () => {
    expect(checkAnswer('Laku noć!', ['Laku noć!'])).toEqual({
      correct: true,
      accentsOff: false,
      expected: 'Laku noć!',
    });
  });

  it('accepts missing diacritics but flags them', () => {
    const r = checkAnswer('laku noc', ['Laku noć!']);
    expect(r.correct).toBe(true);
    expect(r.accentsOff).toBe(true);
    expect(r.expected).toBe('Laku noć!');
  });

  it('accepts dj and d for đ', () => {
    expect(checkAnswer('djak', ['đak']).accentsOff).toBe(true);
    expect(checkAnswer('dak', ['đak']).correct).toBe(true);
  });

  it('flags a wrong diacritic (c for č where ć is needed counts as accents off)', () => {
    const r = checkAnswer('kuča', ['kuća']);
    expect(r).toMatchObject({ correct: true, accentsOff: true });
  });

  it('matches any accepted alternative', () => {
    const accepted = ['Dobro sam, hvala.', 'Hvala, dobro sam.'];
    expect(checkAnswer('hvala dobro sam', accepted)).toMatchObject({
      correct: true,
      expected: 'Hvala, dobro sam.',
    });
  });

  it('rejects a wrong answer and shows the first accepted one', () => {
    expect(checkAnswer('dobro si', ['Dobro sam.'])).toEqual({
      correct: false,
      accentsOff: false,
      expected: 'Dobro sam.',
    });
  });

  it('rejects an empty answer', () => {
    expect(checkAnswer('   ', ['Da.']).correct).toBe(false);
  });
});
