// What an answer proves about each word, on the real course.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { combine, evidence, NO_HELP, type Help } from '../src/engine/evidence.ts';
import { seeded } from '../src/engine/random.ts';
import { itemsIn, JUMP_MAX, reviewOrder, reviewSession, testOutSession, unitsToSkip } from '../src/engine/session.ts';
import { dayNumber, keyOfDay } from '../src/progress/dates.ts';
import { completeUnit, dueItems, emptyProgress, finishLesson, isWordItem, reviewsLeft, wordItem, type Progress } from '../src/progress/progress.ts';
import { introduce, isWeak } from '../src/progress/srs.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const grade = (ex: Partial<Exercise>, answer: string, help: Help = NO_HELP) => {
  const full = { id: 'x', reviewed: true, ...ex } as Exercise;
  const step = { key: 'x', ex: full, unitId: 'b2-40', targets: itemsIn(full, course.glossary) };
  return Object.fromEntries(evidence(course, step, { feedback: evaluate(full, answer, course), answer }, help).map((i) => [i.id, i.how]));
};
const write = { type: 'type', direction: 'to-sr', prompt: 'I live in a big city.', accepted: ['Živim u velikom gradu.'] } as Partial<Exercise>;

describe('evidence', () => {
  it('a sentence written from memory proves every word in it', () => {
    const r = grade(write, 'živim u velikom gradu');
    for (const id of ['w:živim', 'w:u', 'w:gradu']) expect(r[id], id).toBe('recalled');
    // Its other forms are kept alive, but have proved nothing themselves.
    expect(r['w:grad']).toBe('related');
    expect(new Set(Object.values(r))).toEqual(new Set(['recalled', 'related']));
  });

  it('one wrong ending marks one word, not the sentence', () => {
    const r = grade(write, 'Živim u velikom grad');
    expect(r['w:gradu']).toBe('missed');
    expect(r['w:živim']).toBe('recalled');
    expect(Object.values(r).filter((h) => h === 'missed')).toHaveLength(1);
  });

  it('a wrong ending also marks the rule it breaks', () => {
    expect(grade({ ...write, grammar: 'some-rule' } as Partial<Exercise>, 'Živim u velikom grad')['g:some-rule']).toBe('missed');
    expect(grade({ ...write, grammar: 'some-rule' } as Partial<Exercise>, 'Živim u velikom')['g:some-rule']).toBe('seen');
  });

  it('nothing right still marks two words at most', () => {
    expect(Object.values(grade(write, 'ne znam')).filter((h) => h === 'missed')).toHaveLength(2);
  });

  it('a slip of the finger is not a word forgotten', () => {
    expect(grade(write, 'Žuvim u velikom gradu')['w:živim']).toBe('helped');
  });

  it('tiles prove less than typing, picking less than tiles, a word looked up nothing', () => {
    const tiles = { ...write, type: 'tiles', distractors: ['grad'] } as Partial<Exercise>;
    expect(grade(tiles, 'Živim u velikom gradu')['w:gradu']).toBe('built');
    const pick = { type: 'fill', text: 'Živim u velikom ___.', translation: 'x', accepted: ['gradu'], options: ['gradu', 'grad'] } as Partial<Exercise>;
    expect(grade(pick, 'gradu')['w:gradu']).toBe('recognised');
    expect(grade({ ...pick, options: undefined } as Partial<Exercise>, 'gradu')).toMatchObject({ 'w:gradu': 'recalled', 'w:živim': 'seen' });
    const looked = grade(write, 'živim u velikom gradu', { words: new Set(['gradu']), hint: false });
    expect(looked['w:gradu']).toBe('helped');
    expect(looked['w:živim']).toBe('recalled');
    // The hint shows the dictionary form: it gives away the form asked for, and the phrase around it.
    const firm = { type: 'type', direction: 'to-sr', prompt: 'I work in a company.', accepted: ['Radim u jednoj firmi.'] } as Partial<Exercise>;
    const other = grade(firm, 'Radim u jednoj firmi', { words: new Set(['firma']), hint: false });
    expect(other['w:u jednoj firmi']).toBe('helped');
    expect(Object.entries(other).filter(([, h]) => h === 'recalled').map(([id]) => id)).toContain('w:radim');
  });

  it('another right way credits the words used and leaves the others alone', () => {
    const r = grade({ type: 'type', direction: 'to-sr', prompt: 'My name is Alberto.', accepted: ['Ja sam Alberto.'] } as Partial<Exercise>, 'Zovem se Alberto');
    expect(Object.values(r)).not.toContain('missed');
    expect(r['w:ja sam'] ?? r['w:ja']).toBe('seen');
  });

  it('little words out of place are not forgotten words', () => {
    expect(Object.values(grade({ type: 'type', direction: 'to-sr', prompt: 'I worked until seven.', accepted: ['Radio sam do sedam.'] } as Partial<Exercise>, 'Sam radio do sedam'))).not.toContain('missed');
  });

  it('English: only the word whose meaning is missing', () => {
    const r = grade({ type: 'type', direction: 'to-en', prompt: 'Pas je u velikom gradu.', accepted: ['The dog is in the big town.'] } as Partial<Exercise>, 'The dog is in the big kitchen');
    expect(r['w:gradu']).toBe('missed');
    expect(r['w:pas']).toBe('built');
  });

  it('pairs: only the words paired wrong', () => {
    const ex = { id: 'm', reviewed: true, type: 'match', pairs: [['pas', 'dog'], ['kuća', 'house'], ['voda', 'water']] } as Exercise;
    const step = { key: 'm', ex, unitId: 'b2-40', targets: ['w:pas', 'w:kuća', 'w:voda'] };
    expect(evidence(course, step, { feedback: { correct: false }, missed: ['pas'] })).toEqual([
      { id: 'w:pas', how: 'missed' }, { id: 'w:kuća', how: 'recognised' }, { id: 'w:voda', how: 'recognised' },
    ]);
  });

  it('over a lesson the mistake counts, then the help, then the best answer', () => {
    expect(['recognised', 'recalled', 'seen'].reduce((a, b) => combine(a as never, b as never), undefined as never)).toBe('recalled');
    expect(combine('recalled', 'helped')).toBe('helped');
    expect(combine('helped', 'missed')).toBe('missed');
  });
});

describe('reviews of a big backlog', () => {
  const D = '2026-12-26';
  const t = dayNumber(D);
  // Everything up to the end of A2, half of it due, some of it weak.
  const units = course.units.filter((u) => u.level <= 'a2');
  let p: Progress = emptyProgress(D);
  for (const u of units) for (const l of u.lessons) p = finishLesson(p, { lessonId: l.id, xp: 0, accuracy: 90, items: [] }, '2026-06-01');
  const rng = seeded(11);
  for (const [k, g] of course.glossary) {
    if (g.unit > units.at(-1)!.id) continue;
    const interval = 1 + Math.floor(rng() * 30);
    const late = Math.floor(rng() * 40) - 20;
    p.cards[wordItem(k)] = { due: t - late, interval, ease: 2.5, reps: 1 + Math.floor(rng() * 5), lapses: rng() < 0.15 ? 1 : 0, last: t - late - interval, made: 0 };
  }
  const due = dueItems(p, D);

  it('shows a day’s work, not the whole pile', () => {
    expect(due.length).toBeGreaterThan(1000);
    expect(reviewsLeft(p, D, due.length)).toBe(24);
    expect(reviewsLeft({ ...p, days: { [D]: { xp: 0, lessons: 0, reviews: 1, answers: 12 } } }, D, due.length)).toBe(12);
    expect(reviewsLeft(p, D, 5)).toBe(5);
    // One "maybe right" does not count: 23 of 24 is still a day's work done.
    expect(reviewsLeft({ ...p, days: { [D]: { xp: 0, lessons: 0, reviews: 2, answers: 23 } } }, D, due.length)).toBe(0);
  });

  it('starts with a few weak ones, and never leaves out the longest overdue', () => {
    const order = reviewOrder(Object.entries(p.cards).filter(([, c]) => c.due <= t), t);
    expect(order).toHaveLength(due.length);
    expect(new Set(order).size).toBe(due.length);
    expect(order.slice(0, 4).every((id) => isWeak(p.cards[id]))).toBe(true);
    const oldest = Math.min(...due.map((id) => p.cards[id].due));
    expect(order.slice(4, 24).some((id) => p.cards[id].due === oldest)).toBe(true);
  });

  it('brings back several due words per question, mostly by asking for Serbian, in varied exercises', () => {
    let words = 0;
    let serbian = 0;
    for (let i = 0; i < 20; i++) {
      const { steps } = reviewSession(course, p, D, 'review', seeded(i));
      expect(steps).toHaveLength(12);
      words += new Set(steps.flatMap((s) => s.targets).filter((id) => p.cards[id]?.due <= t)).size;
      serbian += steps.filter(({ ex }) => (ex.type === 'fill' && !ex.options) || ((ex.type === 'type' || ex.type === 'tiles') && ex.direction === 'to-sr')).length;
      const kinds = Object.values(Object.groupBy(steps, (s) => s.ex.type)).map((s) => s!.length);
      expect(Math.max(...kinds)).toBeLessThanOrEqual(7);
      expect(steps.every((s) => s.targets.length > 0)).toBe(true);
    }
    expect(words / 20).toBeGreaterThan(24);
    // A fifth of these words were met once: they are still asked the easy way.
    expect(serbian / 240).toBeGreaterThan(0.4);
  });
});

describe('jumping ahead', () => {
  it('asks about every unit it skips, and more for more units', () => {
    const target = course.units[JUMP_MAX - 1];
    const s = testOutSession(course, target, seeded(3));
    expect(s.steps.length).toBeGreaterThanOrEqual(JUMP_MAX * 3);
    for (const u of unitsToSkip(course, target)) expect(s.steps.filter((x) => x.unitId === u.id).length, u.id).toBeGreaterThanOrEqual(3);
    const serbian = s.steps.filter(({ ex }) => (ex.type === 'type' || ex.type === 'tiles') && ex.direction === 'to-sr').length;
    expect(serbian).toBeGreaterThanOrEqual(JUMP_MAX - 2);
    expect(testOutSession(course, course.units[0], seeded(3)).steps.length).toBeGreaterThanOrEqual(20);
  });

  it('units already done are not asked again', () => {
    let p = emptyProgress('2026-12-26');
    for (const u of course.units.slice(0, 5)) p = completeUnit(p, { unitId: u.id, lessonIds: [], itemIds: [] }, '2026-12-26');
    expect(unitsToSkip(course, course.units[7], p).map((u) => u.id)).toEqual(course.units.slice(5, 8).map((u) => u.id));
  });

  it('spreads the words of skipped units over a month', () => {
    const ids = [...course.glossary.keys()].slice(0, 600).map(wordItem);
    const p = completeUnit(emptyProgress('2026-12-26'), { unitId: 'a1-01', lessonIds: [], itemIds: ids, testedOut: true }, '2026-12-26');
    const t = dayNumber('2026-12-26');
    for (let d = 0; d < 32; d++) expect(Object.values(p.cards).filter((c) => c.due === t + d).length).toBeLessThan(30);
    expect(dueItems(p, keyOfDay(t + 1)).filter(isWordItem)).toEqual([]);
    expect(introduce(0).interval).toBe(1);
  });
});
