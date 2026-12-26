import { describe, expect, it } from 'vitest';
import { buildCourse } from '../content/course.ts';
import type { Unit } from '../content/schema.ts';
import { emptyProgress, ProgressSchema } from '../progress/progress.ts';
import { grade, introduce, mastery, type Card, type Recall } from '../progress/srs.ts';
import { wordTally } from './mastery.ts';
import { sessionXp } from './session.ts';

const after = (...answers: [day: number, how: Recall][]): Card => answers.reduce<Card | undefined>((c, [day, how]) => (c ? grade(c, how, day) : introduce(day, { how })), undefined)!;

describe('seen, learning, mastered', () => {
  it('a word only met is seen', () => {
    expect(mastery(after([0, 'seen']))).toBe('seen');
    expect(mastery(introduce(0, { known: 10 }))).toBe('seen'); // jumped over
  });
  it('a word used or remembered is being learned', () => {
    expect(mastery(after([0, 'built']))).toBe('learning');
    expect(mastery(after([0, 'recognised'], [1, 'recognised']))).toBe('learning');
  });
  it('mastered takes two days of writing it and three weeks without it', () => {
    expect(mastery(after([0, 'recalled'], [1, 'recalled'], [4, 'recalled']))).toBe('learning');
    expect(mastery(after([0, 'recalled'], [21, 'recalled']))).toBe('mastered');
    expect(mastery(after([0, 'recalled'], [1, 'recalled'], [10, 'recalled'], [31, 'recalled']))).toBe('mastered');
  });
  it('twice on one day is one day', () => {
    expect(mastery(after([0, 'seen'], [30, 'recalled'], [30, 'recalled']))).toBe('learning');
  });
  it('recognising or building it is not enough', () => {
    expect(mastery(after([0, 'recalled'], [30, 'recognised'], [60, 'built'], [90, 'recognised']))).toBe('learning');
  });
  it('forgetting starts again, looking it up undoes the three weeks', () => {
    expect(mastery(after([0, 'recalled'], [30, 'recalled'], [90, 'missed']))).toBe('seen');
    expect(mastery(after([0, 'recalled'], [30, 'recalled'], [900, 'helped']))).toBe('learning');
  });
  it('progress saved before keeps its schedule and starts counting now', () => {
    const old = { due: 40, interval: 30, ease: 2.5, reps: 5, lapses: 0, last: 10, made: 0 };
    expect(mastery(old)).toBe('learning');
    const next = grade(old, 'recalled', 40);
    expect(next).toMatchObject({ typed: 1, kept: 30 });
    expect(next.interval).toBeGreaterThan(30);
    expect(ProgressSchema.parse({ ...emptyProgress('2026-01-01'), cards: { 'w:da': next } }).cards['w:da']).toEqual(next);
  });
});

describe('the count of words', () => {
  it('counts dictionary words, not forms, and phrases apart', () => {
    const unit = {
      id: 'a1-01', level: 'a1', section: 1, title: 'x', titleEn: 'x', situation: 'x', reviewed: true, glossaryEn: {}, grammar: [], lessons: [],
      glossary: { šuma: { en: 'forest', vocab: 'šuma' }, šumu: { en: 'forest', vocab: 'šuma' }, da: { en: 'yes', vocab: 'da' }, 'laku noć': { en: 'good night' } },
    } as unknown as Unit;
    const course = buildCourse([unit], []);
    const cards = { 'w:šuma': introduce(0), 'w:šumu': after([0, 'recalled'], [30, 'recalled']), 'w:da': introduce(0), 'w:laku noć': introduce(0), 'w:gone': introduce(0), 'g:x': introduce(0) };
    expect(wordTally(course, { ...emptyProgress('2026-01-01'), cards })).toEqual({ words: { seen: 1, learning: 0, mastered: 1 }, phrases: { seen: 1, learning: 0, mastered: 0 } });
  });
});

describe('XP', () => {
  it('a failed test earns nothing, a passed one still does', () => {
    expect(sessionXp('test-out', { perfect: false, passed: false })).toBe(0);
    expect(sessionXp('test-out', { perfect: false, passed: true })).toBe(20);
    expect(sessionXp('unit-review', { perfect: false, passed: false })).toBe(0);
    expect(sessionXp('unit-review', { perfect: false, passed: true })).toBe(15);
    expect(sessionXp('unit-review', { perfect: true, passed: true })).toBe(20);
    expect(sessionXp('checkpoint', { perfect: false, passed: false })).toBe(0);
    expect(sessionXp('checkpoint', { perfect: false, passed: true })).toBe(20);
    expect(sessionXp('review', { perfect: false, passed: false })).toBe(10);
  });
});
