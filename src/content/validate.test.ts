import { describe, expect, it } from 'vitest';
import { findUnreviewed, validateContent, type ContentFile } from './validate.ts';

const unit = (overrides: Record<string, unknown> = {}) => ({
  id: 'a1-01',
  level: 'a1',
  title: 'Hello',
  situation: 'Meeting someone for the first time',
  reviewed: false,
  lessons: [
    {
      id: 'a1-01-l1',
      title: 'Greetings',
      reviewed: false,
      exercises: [{ id: 'a1-01-l1-e1', type: 'matching', reviewed: true }],
    },
  ],
  ...overrides,
});

const word = (overrides: Record<string, unknown> = {}) => ({
  id: 'zdravo',
  lemma: 'zdravo',
  english: 'hi; hello',
  pos: 'interjection',
  unit: 'a1-01',
  register: 'informal',
  reviewed: false,
  ...overrides,
});

const unitFile = (data: unknown, path = 'content/units/a1-01.json'): ContentFile => ({ path, data });
const vocabFile = (data: unknown): ContentFile => ({ path: 'content/vocab.json', data });

describe('validateContent', () => {
  it('accepts valid content', () => {
    expect(validateContent(vocabFile([word()]), [unitFile(unit())])).toEqual([]);
  });

  it('accepts an empty project', () => {
    expect(validateContent(vocabFile([]), [])).toEqual([]);
  });

  it('rejects a missing reviewed flag', () => {
    const errors = validateContent(vocabFile([]), [unitFile(unit({ reviewed: undefined }))]);
    expect(errors.join('\n')).toMatch(/\$\.reviewed/);
  });

  it('rejects unknown fields (catches typos)', () => {
    const errors = validateContent(vocabFile([word({ lemmma: 'x' })]), [unitFile(unit())]);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects Cyrillic anywhere', () => {
    const errors = validateContent(vocabFile([word({ notes: 'здраво' })]), [unitFile(unit())]);
    expect(errors.join('\n')).toMatch(/Cyrillic/);
  });

  it('allows Latin diacritics', () => {
    const errors = validateContent(vocabFile([word({ lemma: 'ćao, čaša, šta, žena, đak, Džon' })]), [
      unitFile(unit()),
    ]);
    expect(errors).toEqual([]);
  });

  it('requires the file name to match the unit id', () => {
    const errors = validateContent(vocabFile([]), [unitFile(unit(), 'content/units/a1-02.json')]);
    expect(errors.join('\n')).toMatch(/file name must be a1-01\.json/);
  });

  it('requires the unit id to match its level', () => {
    const errors = validateContent(vocabFile([]), [unitFile(unit({ level: 'a2' }))]);
    expect(errors.join('\n')).toMatch(/does not match level/);
  });

  it('rejects duplicate ids across units', () => {
    const second = unit({ id: 'a1-02' });
    const errors = validateContent(vocabFile([]), [
      unitFile(unit()),
      unitFile(second, 'content/units/a1-02.json'),
    ]);
    expect(errors.join('\n')).toMatch(/duplicate id "a1-01-l1"/);
  });

  it('rejects vocabulary pointing to a missing unit', () => {
    const errors = validateContent(vocabFile([word({ unit: 'a1-07' })]), [unitFile(unit())]);
    expect(errors.join('\n')).toMatch(/a1-07, which does not exist/);
  });

  it('rejects malformed ids', () => {
    const errors = validateContent(vocabFile([word({ id: 'Zdravo!' })]), [unitFile(unit())]);
    expect(errors.join('\n')).toMatch(/\$\[0\]\.id/);
  });
});

describe('findUnreviewed', () => {
  it('lists every unreviewed item with an id', () => {
    const ids = findUnreviewed(unitFile(unit())).map((i) => i.id);
    expect(ids).toEqual(['a1-01', 'a1-01-l1']);
  });
});
