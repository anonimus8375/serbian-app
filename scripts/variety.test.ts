// A word that comes back in a review stands in another sentence than last time, as far as the course has one.
import { describe, expect, it } from 'vitest';
import { evidence } from '../src/engine/evidence.ts';
import { seeded } from '../src/engine/random.ts';
import { itemsIn, markOfStep, reviewSession, type SessionStep } from '../src/engine/session.ts';
import { answerReview, emptyProgress, ProgressSchema, type Progress } from '../src/progress/progress.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const START = 20450;
const day = (n: number) => new Date((START + n) * 864e5).toISOString().slice(0, 10);

/** A learner at this unit, with the words of the last few units due. */
function learner(upTo: number): Progress {
  const p = emptyProgress(day(-300));
  course.units.slice(0, upTo + 1).forEach((u, n) => {
    for (const l of u.lessons) {
      p.lessons[l.id] = { times: 2, first: day(-300), last: day(-200), best: 90 };
      if (n > upTo - 8) for (const e of l.exercises) for (const id of itemsIn(e, course.glossary)) p.cards[id] ??= { due: START, interval: 3, ease: 2.3, last: START - 3, reps: 2, lapses: 0, made: 1 };
    }
  });
  return p;
}

const answerOf = (s: SessionStep) => (s.ex.type === 'listen' ? s.ex.text : 'accepted' in s.ex ? s.ex.accepted[0] : undefined);

describe('reviews vary the sentence', () => {
  it.each([45, 120])('seldom the same one twice running (learner at unit %i)', (upTo) => {
    let p = learner(upTo);
    const rng = seeded(upTo);
    const last = new Map<string, string>();
    let [same, all] = [0, 0];
    for (let d = 0; d < 40; d++) {
      for (const s of reviewSession(course, p, day(d), 'review', rng).steps) {
        const said = markOfStep(s);
        const items = evidence(course, s, { feedback: { correct: true, unsure: false }, answer: answerOf(s) }).map((i) => ({ ...i, said }));
        for (const { id, how } of items) {
          if (!said || how === 'seen' || how === 'related' || p.cards[id].due > START + d) continue;
          if (last.has(id)) {
            all++;
            if (last.get(id) === said) same++;
          }
          last.set(id, said);
        }
        p = answerReview(p, items, true, day(d));
      }
    }
    expect(all).toBeGreaterThan(80);
    expect(same / all).toBeLessThan(0.25); // more than half before
  });

  it('the mark of the last sentence changes no date, interval or count, and older saves do without it', () => {
    const p = learner(5);
    const id = Object.keys(p.cards)[0];
    const [plain, marked] = [undefined, 'abcd'].map((said) => answerReview(p, [{ id, how: 'recalled', said }], true, day(0)).cards[id]);
    expect(marked).toEqual({ ...plain, said: 'abcd' });
    expect(plain).not.toHaveProperty('said');
    expect(ProgressSchema.parse(JSON.parse(JSON.stringify({ ...p, cards: { [id]: marked } }))).cards[id].said).toBe('abcd');
  });

  it('a word with one sentence, had last time, is met in another form of it, for no more credit than before', () => {
    let found = 0;
    for (const upTo of [45, 90, 120]) {
      const p = learner(upTo);
      for (let d = 0; d < 6; d++)
        for (const s of reviewSession(course, p, day(d), 'review', seeded(d)).steps) {
          const said = markOfStep(s);
          for (const t of s.targets) if (said && p.cards[t]) p.cards[t] = { ...p.cards[t], said };
        }
      const s = reviewSession(course, p, day(7), 'review', seeded(1));
      for (const step of s.steps) {
        const related = evidence(course, step, { feedback: { correct: true, unsure: false }, answer: answerOf(step) }).filter((i) => i.how === 'related' && p.cards[i.id]);
        if (related.length) found++;
        for (const { id } of related) expect(step.targets).not.toContain(id);
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});
