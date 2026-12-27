import { describe, expect, it } from 'vitest';
import { buildCourse } from '../content/course.ts';
import type { Exercise, Unit } from '../content/schema.ts';
import { emptyProgress, finishLesson, completeUnit, dueItems, wordItem } from '../progress/progress.ts';
import { evaluate } from './evaluate.ts';
import { pathNodes } from './path.ts';
import { seeded } from './random.ts';
import { shortMeaning } from './meaning.ts';
import { requiredRounds, roundsDone, wordExercise } from './rounds.ts';
import { itemsIn, lessonSession, listeningSession, prepareNext, reviewable, reviewSession, roundSession, unitReviewSession } from './session.ts';

const D = '2026-12-21';

const dlg = (id: string, line: string, options: string[], extra: Partial<Exercise> = {}): Exercise =>
  ({ id, type: 'dialogue', reviewed: false, speaker: 'ana', line, translation: 'x', options, correct: 0, ...extra }) as Exercise;

const unit1: Unit = {
  id: 'a1-01',
  level: 'a1',
  section: 1,
  title: 'Zdravo!',
  titleEn: 'Hello',
  situation: 'x',
  reviewed: false,
  glossary: { zdravo: { en: 'hi' }, ćao: { en: 'hi, bye' }, 'laku noć': { en: 'good night' }, 'dobro jutro': { en: 'good morning' } },
  glossaryEn: {},
  grammar: [{ id: 'greetings', title: 'Greetings', summary: 'x', reviewed: false, blocks: [{ type: 'text', text: 'x' }] }],
  lessons: [
    {
      id: 'a1-01-l1',
      title: 'One',
      kind: 'parts',
      reviewed: false,
      exercises: [
        dlg('e1', 'Zdravo!', ['Ćao!', 'Laku noć!']),
        { id: 'e2', type: 'fill', reviewed: false, text: '___ jutro!', translation: 'Good morning', accepted: ['Dobro'], grammar: 'greetings' } as Exercise,
      ],
    },
    {
      id: 'a1-01-l2',
      title: 'Two',
      kind: 'your-turn',
      reviewed: false,
      exercises: [
        dlg('e1', 'Laku noć!', ['Laku noć!', 'Dobro jutro!']),
        {
          id: 'e2', type: 'roleplay', reviewed: false, start: 'a',
          nodes: { a: { speaker: 'ana', line: 'Ćao!', translation: 'x', replies: [{ text: 'Ćao!', next: null }, { text: 'Laku noć!', next: null, wrong: 'no' }] } },
        } as Exercise,
      ],
    },
  ],
};
const unit2: Unit = { ...unit1, id: 'a1-02', glossary: {}, grammar: [], lessons: [{ ...unit1.lessons[0], id: 'a1-02-l1' }] };
const course = buildCourse([unit2, unit1], [{ id: 'ana', name: 'Ana', gender: 'f', color: 'purple' }]);

describe('path', () => {
  it('starts at the first lesson and locks the rest', () => {
    const nodes = pathNodes(course, emptyProgress(D));
    expect(nodes.map((n) => n.state)).toEqual(['current', 'locked', 'locked', 'locked', 'locked']);
    expect(nodes[2].kind).toBe('review');
  });

  it('moves on as lessons and units are done', () => {
    let p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l1', xp: 10, accuracy: 100, items: [] }, D);
    p = finishLesson(p, { lessonId: 'a1-01-l2', xp: 10, accuracy: 100, items: [] }, D);
    // A word lesson takes two rounds, a "your turn" lesson one.
    expect(pathNodes(course, p).map((n) => n.state)).toEqual(['current', 'done', 'locked', 'locked', 'locked']);
    p = finishLesson(p, { lessonId: 'a1-01-l1', xp: 10, accuracy: 100, items: [] }, D);
    expect(pathNodes(course, p).map((n) => n.state)).toEqual(['done', 'done', 'current', 'locked', 'locked']);
    p = completeUnit(p, { unitId: 'a1-01', lessonIds: [], itemIds: [] }, D);
    expect(pathNodes(course, p).map((n) => n.state)).toEqual(['done', 'done', 'done', 'current', 'locked']);
  });
});

describe('sessions', () => {
  it('a lesson keeps its order and grades words, chunks and grammar', () => {
    const s = lessonSession(course, unit1, unit1.lessons[0]);
    expect(s.steps.map((x) => x.ex.id)).toEqual(['e1', 'e2']);
    // "Laku noć!" is a wrong option there: ruling it out doesn't count as practice.
    expect(s.steps[0].targets.sort()).toEqual(['w:zdravo', 'w:ćao']);
    expect(s.steps[1].targets).toEqual(['w:dobro jutro', 'g:greetings']);
  });

  it('mixes exercises from finished lessons into a new lesson, due words first', () => {
    let p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l1', xp: 10, accuracy: 50, items: [{ id: wordItem('zdravo'), how: 'missed' }] }, D);
    p = finishLesson(p, { lessonId: 'a1-01-l2', xp: 10, accuracy: 100, items: [{ id: wordItem('laku noć'), how: 'recognised' }] }, D);
    // Only sentences and gaps come back, so the lesson done needs one with the word due.
    const heard = { id: 'e3', type: 'listen', reviewed: false, text: 'Zdravo! Ćao!', translation: 'Hi! Bye!', answer: 'type' } as Exercise;
    const [first, last] = unit1.lessons;
    const longer = buildCourse([unit2, { ...unit1, lessons: [{ ...first, exercises: [...first.exercises, heard] }, last] }], [{ id: 'ana', name: 'Ana', gender: 'f', color: 'purple' }]);
    const s = lessonSession(longer, unit2, unit2.lessons[0], p, D, seeded(5));
    const recycled = s.steps.filter((x) => x.recycled);
    expect(recycled.length).toBeGreaterThan(0);
    expect(recycled.flatMap((r) => r.targets)).toContain('w:zdravo'); // the due one is among them
    expect(recycled.every((r) => r.lessonId !== 'a1-02-l1')).toBe(true);
    expect(s.steps.filter((x) => !x.recycled).map((x) => x.ex.id)).toEqual(['e1', 'e2']);
    // Never another dialogue: a session has its own at most.
    expect(recycled.map((r) => r.ex.type)).not.toContain('dialogue');
    expect(new Set(s.steps.map((x) => x.key)).size).toBe(s.steps.length);
  });

  it('a first lesson has nothing to recycle', () => {
    const s = lessonSession(course, unit1, unit1.lessons[0], emptyProgress(D), D);
    expect(s.steps.some((x) => x.recycled)).toBe(false);
  });

  it('finds chunks as one item', () => {
    expect(itemsIn(dlg('x', 'Dobro jutro!', ['Ćao!', 'Zdravo!']), course.glossary)).toContain('w:dobro jutro');
  });

  it('a unit review mixes the unit and ends with a roleplay', () => {
    const s = unitReviewSession(course, unit1, seeded(1));
    expect(s.steps.at(-1)!.ex.type).toBe('roleplay');
    expect(s.steps.length).toBeLessThanOrEqual(19);
    expect(new Set(s.steps.map((x) => x.key)).size).toBe(s.steps.length);
  });

  it('a review practises due items with exercises from finished lessons', () => {
    const p = finishLesson(
      emptyProgress(D),
      { lessonId: 'a1-01-l1', xp: 10, accuracy: 50, items: [{ id: wordItem('zdravo'), how: 'missed' }] },
      D,
    );
    const s = reviewSession(course, p, D, 'review', seeded(2));
    expect(s.steps).toHaveLength(1);
    expect(s.steps[0].ex.id).toBe('e1');
    expect(s.steps[0].lessonId).toBe('a1-01-l1');
    expect(s.steps[0].targets).toEqual(['w:zdravo']);
  });

  it('falls back to a flashcard when no finished exercise has the word', () => {
    const p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l2', xp: 10, accuracy: 0, items: [{ id: wordItem('ćao'), how: 'missed' }] }, D);
    const s = reviewSession(course, p, D, 'weak', seeded(3));
    expect(s.steps).toHaveLength(1);
    expect(['choice', 'type']).toContain(s.steps[0].ex.type);
  });

  it('items that can no longer come up do not take the place of the others', () => {
    const p = finishLesson(
      emptyProgress(D),
      {
        lessonId: 'a1-01-l1',
        xp: 10,
        accuracy: 0,
        items: [...Array.from({ length: 12 }, (_, i) => `w:gone${i}`), 'g:gone', 'g:greetings', wordItem('zdravo')].map((id) => ({ id, how: 'missed' as const })),
      },
      D,
    );
    const can = reviewable(course, p);
    expect(Object.keys(p.cards).filter(can).sort()).toEqual(['g:greetings', 'w:zdravo']);
    expect(reviewSession(course, p, D, 'review', seeded(5)).steps).toHaveLength(2);
    expect(dueItems(p, D, can)).toHaveLength(2);
  });

  it('gets ready bit by bit, and then says it is done', () => {
    const p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l1', xp: 10, accuracy: 100, items: [] }, D);
    const fresh = buildCourse([unit1], []);
    expect([prepareNext(fresh, p), prepareNext(fresh, p), prepareNext(fresh, p)]).toEqual([true, true, false]);
  });

  it('listening uses other people’s lines from finished lessons only', () => {
    const p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l1', xp: 10, accuracy: 100, items: [] }, D);
    const s = listeningSession(course, p, seeded(4));
    expect(s.steps.map((x) => (x.ex as { text: string }).text)).toEqual(['Zdravo!']);
  });
});

describe('rounds', () => {
  const lesson = unit1.lessons[0];
  const after = (times: number) => {
    let p = emptyProgress(D);
    for (let i = 0; i < times; i++) p = finishLesson(p, { lessonId: lesson.id, xp: 10, accuracy: 100, items: [] }, D);
    return p;
  };

  it('counts rounds up to gold', () => {
    expect([0, 1, 2, 3, 4].map((n) => roundsDone(after(n), unit1, lesson))).toEqual([0, 1, 2, 3, 3]);
  });

  it('a unit finished before rounds existed stays finished, with gold still open', () => {
    const p = completeUnit(after(1), { unitId: 'a1-01', lessonIds: ['a1-01-l1', 'a1-01-l2'], itemIds: [] }, D);
    expect(roundsDone(p, unit1, lesson)).toBe(requiredRounds(lesson));
    expect(pathNodes(course, p)[0].state).toBe('done');
  });

  it('round 1 teaches as written, round 2 asks the words from memory', () => {
    expect(roundSession(course, unit1, lesson, after(0), D, seeded(1)).steps.filter((s) => !s.meet).map((s) => s.ex.id)).toEqual(['e1', 'e2']);
    const second = roundSession(course, unit1, lesson, after(1), D, seeded(1));
    expect(second.round).toBe(2);
    expect(second.steps.some((s) => s.recall)).toBe(true);
  });

  it('accepts every word with the meaning asked for', () => {
    const ex = wordExercise(course, 'zdravo', 'type', 0, seeded(1));
    expect(ex.type === 'type' && ex.accepted).toEqual(['zdravo', 'ćao']);
  });
});

describe('short meanings', () => {
  it.each([
    ['fine (as object): platio sam kaznu', 'fine (as object)'],
    ['yes; also “to” before a verb', 'yes'],
    ['mum (as object: ličim na mamu)', 'mum (as object)'],
    ['times (dva puta = twice)', 'times'],
    ['bread', 'bread'],
  ])('%s → %s', (en, short) => expect(shortMeaning(en)).toBe(short));
});

describe('evaluate', () => {
  it('accepts any right option in a dialogue', () => {
    const ex = dlg('d', 'Zdravo!', ['Zdravo!', 'Ćao!', 'Laku noć!'], { alsoCorrect: [1] } as Partial<Exercise>);
    expect(evaluate(ex, 'Ćao!').correct).toBe(true);
    expect(evaluate(ex, 'Laku noć!')).toEqual({ correct: false, accentsOff: false, expected: 'Zdravo!' });
  });

  it('checks built dialogue replies like typed answers', () => {
    const ex = dlg('d', 'Zdravo!', ['Laku noć!', 'Ćao!'], { buildWith: ['jutro'] } as Partial<Exercise>);
    expect(evaluate(ex, 'laku noc').accentsOff).toBe(true);
  });

  it('shows the whole sentence for fill and aspect', () => {
    const fill = unit1.lessons[0].exercises[1];
    expect(evaluate(fill, 'dobro')).toEqual({ correct: true, accentsOff: false, expected: 'Dobro jutro!' });
    const aspect = { id: 'a', type: 'aspect', reviewed: false, text: 'Juče sam ___ pismo.', translation: 'x', options: ['pisao', 'napisao'], correct: 1, why: 'x' } as Exercise;
    expect(evaluate(aspect, 'pisao')).toEqual({ correct: false, accentsOff: false, expected: 'Juče sam napisao pismo.' });
  });

  it('listening: picked must match, typed may miss accents', () => {
    const pickEx = { id: 'l', type: 'listen', reviewed: false, text: 'Laku noć!', translation: 'x', answer: 'pick', options: ['Laku noć!', 'Ćao!'] } as Exercise;
    expect(evaluate(pickEx, 'Ćao!').correct).toBe(false);
    const typeEx = { ...pickEx, answer: 'type', options: undefined } as Exercise;
    expect(evaluate(typeEx, 'laku noc')).toMatchObject({ correct: true, accentsOff: true });
  });
});
