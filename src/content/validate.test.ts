import { describe, expect, it } from 'vitest';
import { findUnreviewed, validateContent, type ContentFile } from './validate.ts';

const characters: ContentFile = {
  path: 'content/characters.json',
  data: [
    { id: 'ana', name: 'Ana', gender: 'f', color: 'purple' },
    { id: 'you', name: 'You', gender: 'm', color: 'blue' },
  ],
};

type Obj = Record<string, unknown>;

const unit = (overrides: Obj = {}, exercises: Obj[] = [dialogue()]) => ({
  id: 'a1-01',
  level: 'a1',
  section: 1,
  title: 'Zdravo!',
  titleEn: 'Hello and goodbye',
  situation: 'Meeting someone at a café',
  reviewed: false,
  glossary: { zdravo: { en: 'hi' }, 'laku noć': { en: 'good night' }, ćao: { en: 'hi, bye' } },
  glossaryEn: { hi: 'zdravo' },
  grammar: [],
  lessons: [{ id: 'a1-01-l1', title: 'Greetings', kind: 'parts', reviewed: false, exercises }],
  ...overrides,
});

function dialogue(overrides: Obj = {}): Obj {
  return {
    id: 'e1',
    type: 'dialogue',
    reviewed: false,
    speaker: 'ana',
    line: 'Zdravo!',
    translation: 'Hi!',
    options: ['Zdravo!', 'Laku noć!'],
    correct: 0,
    ...overrides,
  };
}

const file = (data: unknown, path = 'content/units/a1-01.json'): ContentFile => ({ path, data });
const vocab = (data: unknown[] = []): ContentFile => ({ path: 'content/vocab.json', data });
const run = (units: ContentFile[], v = vocab(), minUses = 0) => validateContent({ vocab: v, characters, units }, { minUses });

describe('validateContent', () => {
  it('accepts valid content', () => {
    expect(run([file(unit())])).toEqual([]);
  });

  it('accepts every exercise type', () => {
    const all = [
      { id: 'c', type: 'conversation', reviewed: false, lines: [
        { speaker: 'ana', text: 'Zdravo!', translation: 'Hi!' },
        { speaker: 'you', text: 'Ćao!', translation: 'Hi!' },
      ] },
      dialogue({ id: 'd' }),
      { id: 't', type: 'tiles', reviewed: false, direction: 'to-sr', prompt: 'Good night!', accepted: ['Laku noć!'], distractors: ['zdravo'] },
      { id: 'y', type: 'type', reviewed: false, direction: 'to-en', prompt: 'Zdravo!', accepted: ['Hi!'] },
      { id: 'l', type: 'listen', reviewed: false, text: 'Ćao!', translation: 'Bye!', answer: 'pick', options: ['Ćao!', 'Zdravo!'] },
      { id: 'm', type: 'match', reviewed: false, pairs: [['zdravo', 'hi'], ['ćao', 'bye'], ['laku noć', 'good night']] },
      { id: 'f', type: 'fill', reviewed: false, text: '___, Ana!', translation: 'Hi, Ana!', accepted: ['Zdravo'], options: ['Zdravo', 'Ćao'] },
      { id: 'a', type: 'aspect', reviewed: false, text: '___!', translation: 'Hi!', options: ['Zdravo', 'Ćao'], correct: 0, why: 'Example.' },
      { id: 'q', type: 'choice', reviewed: false, question: 'Which means hi?', optionsLang: 'sr', options: ['Zdravo', 'Laku noć'], correct: 0 },
      { id: 'r', type: 'roleplay', reviewed: false, start: 'n1', nodes: {
        n1: { speaker: 'ana', line: 'Zdravo!', translation: 'Hi!', replies: [
          { text: 'Ćao!', next: null },
          { text: 'Laku noć!', next: null, wrong: 'It is not night.' },
        ] },
      } },
    ];
    expect(run([file(unit({}, all))])).toEqual([]);
  });

  it('rejects Cyrillic anywhere', () => {
    const errors = run([file(unit({ title: 'Здраво' }))]);
    expect(errors.some((e) => e.includes('Cyrillic'))).toBe(true);
  });

  it('rejects Croatian and ijekavian forms, but not words that merely contain them', () => {
    expect(run([file(unit({ title: 'Jučer' }))]).some((e) => e.includes('not standard Serbian'))).toBe(true);
    expect(run([file(unit({ title: 'Lijepo je' }))]).some((e) => e.includes('not standard Serbian'))).toBe(true);
    expect(run([file(unit({ title: 'Kinoteka' }))]).some((e) => e.includes('not standard Serbian'))).toBe(false);
  });

  it('reports schema errors with a readable path', () => {
    const errors = run([file(unit({}, [dialogue({ options: [] })]))]);
    expect(errors.some((e) => e.includes('$.lessons[0].exercises[0].options'))).toBe(true);
  });

  it('requires the file name to match the unit id', () => {
    const errors = run([file(unit(), 'content/units/a1-02.json')]);
    expect(errors).toContain('content/units/a1-02.json: file name must be a1-01.json to match the unit id');
  });

  it('requires a hint for every Serbian word', () => {
    const errors = run([file(unit({}, [dialogue({ line: 'Zdravo, brate!' })]))]);
    expect(errors.some((e) => e.includes('no hint for "brate"'))).toBe(true);
  });

  it('needs no hint for character names, and counts chunks', () => {
    expect(run([file(unit({}, [dialogue({ line: 'Zdravo, Ana! Laku noć!' })]))])).toEqual([]);
  });

  it('lets later units use earlier glossaries', () => {
    const second = unit({ id: 'a1-02', glossary: {}, lessons: [
      { id: 'a1-02-l1', title: 'x', kind: 'parts', reviewed: false, exercises: [dialogue()] },
    ] });
    expect(run([file(unit()), file(second, 'content/units/a1-02.json')])).toEqual([]);
  });

  it('checks speakers, indexes and grammar references', () => {
    const errors = run([file(unit({}, [dialogue({ speaker: 'zoran', correct: 5, grammar: 'nope' })]))]);
    expect(errors.some((e) => e.includes('unknown speaker "zoran"'))).toBe(true);
    expect(errors.some((e) => e.includes('correct 5 is out of range'))).toBe(true);
    expect(errors.some((e) => e.includes('grammar card "nope"'))).toBe(true);
  });

  it('checks roleplay graphs', () => {
    const rp = { id: 'r', type: 'roleplay', reviewed: false, start: 'n1', nodes: {
      n1: { speaker: 'ana', line: 'Zdravo!', translation: 'Hi!', replies: [
        { text: 'Ćao!', next: 'n9' },
        { text: 'Zdravo!', next: null, wrong: 'x' },
      ] },
    } };
    const errors = run([file(unit({}, [rp]))]);
    expect(errors.some((e) => e.includes('leads to missing "n9"'))).toBe(true);
  });

  it('rejects a tile distractor that is part of the answer', () => {
    const t = { id: 't', type: 'tiles', reviewed: false, direction: 'to-sr', prompt: 'Good night', accepted: ['Laku noć'], distractors: ['noć'] };
    expect(run([file(unit({}, [t]))]).some((e) => e.includes('distractor "noć"'))).toBe(true);
  });

  it('finds duplicate ids and vocab pointing at missing units', () => {
    const lessons = [
      { id: 'a1-01-l1', title: 'x', kind: 'parts', reviewed: false, exercises: [dialogue(), dialogue()] },
    ];
    const errors = run(
      [file(unit({ lessons }))],
      vocab([{ id: 'hvala', lemma: 'hvala', english: 'thanks', pos: 'interjection', unit: 'a1-09', reviewed: false }]),
    );
    expect(errors.some((e) => e.includes('duplicate exercise id'))).toBe(true);
    expect(errors.some((e) => e.includes('unit a1-09, which does not exist'))).toBe(true);
  });

  it('requires each new word to be practised in several exercises', () => {
    const errors = run([file(unit())], vocab(), 3);
    expect(errors).toContain('content/units/a1-01.json: "zdravo" is practised in 1 exercise(s); new words need at least 3');
  });

  it('counts the forms of a word together, and asks less of forms of an older word', () => {
    const words = vocab([
      { id: 'zdravo', lemma: 'zdravo', english: 'hello', pos: 'interjection', unit: 'a1-01', reviewed: false },
    ]);
    const say = (line: string, id: string) => dialogue({ id, line });
    const glossary = { zdravo: { en: 'hello', vocab: 'zdravo' }, 'laku noć': { en: 'good night' } };
    const first = unit({ glossary }, ['a', 'b', 'c'].map((id) => say('Zdravo! Laku noć!', id)));
    const later = (line: string) =>
      file(
        unit({
          id: 'a1-02',
          glossary: { zdravi: { en: 'hello (plural)', vocab: 'zdravo' } },
          lessons: [{ id: 'a1-02-l1', title: 'x', kind: 'parts', reviewed: false, exercises: [say(line, 'd')] }],
        }),
        'content/units/a1-02.json',
      );
    const missing = (line: string) => run([file(first), later(line)], words, 3).filter((e) => e.includes('"zdravi"'));
    expect(missing('Zdravi! Laku noć!')).toEqual([]);
    expect(missing('Zdravo! Laku noć!')).toEqual(['content/units/a1-02.json: "zdravi" is never practised']);
  });

  it('rejects glossary keys that are not normalised', () => {
    const errors = run([file(unit({ glossary: { Zdravo: { en: 'hi' }, 'laku noć': { en: 'x' }, ćao: { en: 'x' } } }))]);
    expect(errors.some((e) => e.includes('should be written "zdravo"'))).toBe(true);
  });
});

describe('findUnreviewed', () => {
  it('lists every unreviewed item with an id', () => {
    const items = findUnreviewed(file(unit()));
    expect(items.map((i) => i.id)).toEqual(['a1-01', 'a1-01-l1', 'e1']);
  });
});
