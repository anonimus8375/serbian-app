import { describe, expect, it } from 'vitest';
import { compileUnit, splitLongLessons, vocabId } from './unit-source.ts';
import type { Lesson } from '../src/content/schema.ts';

const ctx = { earlierWords: ['kafa'], speakers: new Set(['ana', 'you']) };
const src = `# a1-99 | Test | Test unit
section: 2
situation: Testing.
reviewed: no

## words
zdravo = hi [interj]
kako si = how are you
dobro = well [adv]
sam = am
noć = night [n f]

## grammar g1 | Title | Summary
Some *text*.
| | A | B
| x | *y* | z
- Zdravo! = Hi!
! A tip.

## lesson Talk [conversation]
talk: Listen
ana: Zdravo! Kako si? = Hi! How are you?
you: Dobro sam. = I'm fine.

say ana: Kako si? = How are you? -> Dobro sam. | Zdravo! | +Dobro!
note: A note.
s: Dobro sam. = I'm fine. / I am fine.
s: Zdravo! = Hi!
fill: ___ sam. = I'm fine. -> Dobro | Noć
grammar: g1
roleplay: Go
@n1 ana: Zdravo! = Hi!
+ Zdravo! -> n2
- Noć! :: No.
@n2 ana: Kako si? = How are you?
+ Dobro sam. -> end
`;

describe('unit source compiler', () => {
  const { unit, vocab } = compileUnit(src, ctx);
  const ex = unit.lessons[0].exercises;

  it('reads the header, words and grammar', () => {
    expect(unit).toMatchObject({ id: 'a1-99', level: 'a1', section: 2, title: 'Test', titleEn: 'Test unit', reviewed: false });
    expect(Object.keys(unit.glossary)).toEqual(['zdravo', 'kako si', 'dobro', 'sam', 'noć']);
    expect(vocab.map((v) => v.id)).toEqual(['zdravo', 'dobro', 'noc']);
    expect(vocab[2]).toMatchObject({ pos: 'noun', gender: 'f' });
    expect(unit.grammar[0].blocks.map((b) => b.type)).toEqual(['text', 'table', 'examples', 'tip']);
  });

  it('builds conversations, dialogues with shuffled options and notes', () => {
    expect(ex[0]).toMatchObject({ type: 'conversation', lines: [{ speaker: 'ana' }, { speaker: 'you' }] });
    const d = ex[1] as Extract<typeof ex[number], { type: 'dialogue' }>;
    expect(d.options[d.correct]).toBe('Dobro sam.');
    expect(d.alsoCorrect?.map((i) => d.options[i])).toEqual(['Dobro!']);
    expect(d.note).toBe('A note.');
  });

  it('turns sentences into different exercise types in rotation', () => {
    expect(ex[2]).toMatchObject({ type: 'tiles', direction: 'to-sr', accepted: ['Dobro sam.'] });
    expect(ex[3]).toMatchObject({ type: 'listen', answer: 'type', text: 'Zdravo!' });
  });

  it('builds fill gaps and roleplays', () => {
    expect(ex[4]).toMatchObject({ type: 'fill', accepted: ['Dobro'], grammar: 'g1' });
    expect(ex[5]).toMatchObject({ type: 'roleplay', start: 'n1' });
  });

  it('asks about a conversation in Serbian, and shows the line that proves the answer', () => {
    const asked = compileUnit(src.replace('say ana:', 'qs: Kako si? -> Dobro | Noć @2\nsay ana:'), { ...ctx, names: { you: 'Alberto' } }).unit.lessons[0].exercises[1];
    expect(asked).toMatchObject({ type: 'choice', question: '*Kako si?*', optionsLang: 'sr', note: 'Alberto: *Dobro sam.*' });
    expect(asked.type === 'choice' && asked.options[asked.correct]).toBe('Dobro');
    expect(() => compileUnit(src.replace('say ana:', 'qs: Kako si? -> Dobro | Noć @9\nsay ana:'), ctx)).toThrow(/line \d+/);
  });

  it('gives a form its hint without making it a word to learn', () => {
    const { unit: u, vocab: v } = compileUnit(src.replace('## grammar', '## forms\ndobra ~ dobro = good (feminine)\n\n## grammar'), ctx);
    expect(u.glossary.dobra).toMatchObject({ en: 'good (feminine)' });
    expect(v.map((x) => x.id)).toEqual(['zdravo', 'dobro', 'noc']);
    expect(u.lessons[0].exercises.flatMap((e) => (e.type === 'tiles' ? e.distractors : []))).not.toContain('dobra');
  });

  it('refuses a hint that is only the name of a card', () => {
    expect(() => compileUnit(src.replace('grammar: g1', 'hint: g1'), ctx as never)).toThrow('write "grammar: g1"');
  });

  it('makes ascii vocabulary ids', () => {
    expect(vocabId('laku noć')).toBe('laku-noc');
    expect(vocabId('đak')).toBe('djak');
  });
});

describe('a conversation told in two lessons', () => {
  const next = '\n## lesson Next [parts]\ns: Dobro sam. = I am fine.\ns: Zdravo! = Hi!\n';
  const more = '\n## more Later\ntalk: Later\nana: Zdravo! = Hi!\nyou: Dobro sam. = I am fine.\n\ns tiles: Dobro sam. = I am fine.\n';
  const [before, after] = [src + next, src + more + next].map((s) => compileUnit(s, ctx).unit.lessons);

  it('puts the second one right after the first, and no other lesson changes its id', () => {
    expect(after.map((l) => l.id)).toEqual([before[0].id, `${before[0].id}b`, ...before.slice(1).map((l) => l.id)]);
    expect(after[1]).toMatchObject({ title: 'Later', kind: 'conversation' });
    const shape = (l: Lesson) => [l.title, l.kind, l.exercises.map((x) => `${x.id} ${x.type}`)];
    expect(after.slice(2).map(shape)).toEqual(before.slice(1).map(shape));
  });
});

describe('splitLongLessons', () => {
  const lesson = (n: number, count: number): Lesson =>
    ({ id: `a1-99-l${n}`, title: `L${n}`, kind: 'parts', reviewed: false,
       exercises: Array.from({ length: count }, (_, i) => ({ id: `e${i + 1}`, type: 'tiles' })) }) as unknown as Lesson;

  it('splits a long last lesson into extra lessons placed before it, keeping old ids', () => {
    const lessons = [lesson(1, 8), lesson(2, 35)];
    splitLongLessons('a1-99', lessons);
    expect(lessons.map((l) => l.id)).toEqual(['a1-99-l1', 'a1-99-l3', 'a1-99-l4', 'a1-99-l2']);
    expect(lessons.map((l) => l.exercises.length)).toEqual([8, 10, 15, 10]);
    expect(lessons[1].exercises[0].id).toBe('e1');
  });

  it('leaves short lessons alone', () => {
    const lessons = [lesson(1, 12), lesson(2, 9)];
    splitLongLessons('a1-99', lessons);
    expect(lessons.map((l) => l.exercises.length)).toEqual([12, 9]);
  });
});
