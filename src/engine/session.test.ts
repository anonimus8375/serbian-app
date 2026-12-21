import { describe, expect, it } from 'vitest';
import { buildCourse } from '../content/course.ts';
import type { Exercise, Unit } from '../content/schema.ts';
import { emptyProgress, finishLesson, completeUnit, wordItem } from '../progress/progress.ts';
import { evaluate } from './evaluate.ts';
import { pathNodes } from './path.ts';
import { seeded } from './random.ts';
import { itemsIn, lessonSession, listeningSession, reviewSession, unitReviewSession } from './session.ts';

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
    expect(pathNodes(course, p).map((n) => n.state)).toEqual(['done', 'done', 'current', 'locked', 'locked']);
    p = completeUnit(p, { unitId: 'a1-01', lessonIds: [], itemIds: [] }, D);
    expect(pathNodes(course, p).map((n) => n.state)).toEqual(['done', 'done', 'done', 'current', 'locked']);
  });
});

describe('sessions', () => {
  it('a lesson keeps its order and grades words, chunks and grammar', () => {
    const s = lessonSession(course, unit1, unit1.lessons[0]);
    expect(s.steps.map((x) => x.ex.id)).toEqual(['e1', 'e2']);
    expect(s.steps[0].targets.sort()).toEqual(['w:laku noć', 'w:zdravo', 'w:ćao']);
    expect(s.steps[1].targets).toEqual(['w:dobro jutro', 'g:greetings']);
  });

  it('mixes exercises from finished lessons into a new lesson, due words first', () => {
    let p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l1', xp: 10, accuracy: 50, items: [{ id: wordItem('zdravo'), correct: false }] }, D);
    p = finishLesson(p, { lessonId: 'a1-01-l2', xp: 10, accuracy: 100, items: [{ id: wordItem('laku noć'), correct: true }] }, D);
    const s = lessonSession(course, unit2, unit2.lessons[0], p, D, seeded(5));
    const recycled = s.steps.filter((x) => x.recycled);
    expect(recycled.length).toBeGreaterThan(0);
    expect(recycled[0].targets).toContain('w:zdravo'); // the due one comes first
    expect(recycled.every((r) => r.lessonId !== 'a1-02-l1')).toBe(true);
    expect(s.steps.filter((x) => !x.recycled).map((x) => x.ex.id)).toEqual(['e1', 'e2']);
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
      { lessonId: 'a1-01-l1', xp: 10, accuracy: 50, items: [{ id: wordItem('zdravo'), correct: false }] },
      D,
    );
    const s = reviewSession(course, p, D, 'review', seeded(2));
    expect(s.steps).toHaveLength(1);
    expect(s.steps[0].ex.id).toBe('e1');
    expect(s.steps[0].lessonId).toBe('a1-01-l1');
    expect(s.steps[0].targets).toEqual(['w:zdravo']);
  });

  it('falls back to a flashcard when no finished exercise has the word', () => {
    const p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l2', xp: 10, accuracy: 0, items: [{ id: wordItem('ćao'), correct: false }] }, D);
    const s = reviewSession(course, p, D, 'weak', seeded(3));
    expect(s.steps).toHaveLength(1);
    expect(['choice', 'listen']).toContain(s.steps[0].ex.type);
  });

  it('listening uses other people’s lines from finished lessons only', () => {
    const p = finishLesson(emptyProgress(D), { lessonId: 'a1-01-l1', xp: 10, accuracy: 100, items: [] }, D);
    const s = listeningSession(course, p, seeded(4));
    expect(s.steps.map((x) => (x.ex as { text: string }).text)).toEqual(['Zdravo!']);
  });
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
