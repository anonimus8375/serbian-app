// Takes every round of every word lesson: the right answers are accepted, no exercise is
// malformed, and together the second rounds ask for every word the course teaches.
import { combine } from '../src/engine/evidence.ts';
import type { Recall } from '../src/progress/srs.ts';
import { describe, expect, it } from 'vitest';
import { glossKey } from '../src/engine/gloss.ts';
import { seeded } from '../src/engine/random.ts';
import { goldRounds, isTranslation, lessonWords, requiredRounds } from '../src/engine/rounds.ts';
import { roundSession, unitReviewSession } from '../src/engine/session.ts';
import { answerReview, emptyProgress, finishLesson, itemKey, isWordItem } from '../src/progress/progress.ts';
import { dayNumber, keyOfDay } from '../src/progress/dates.ts';
import { pathNodes } from '../src/engine/path.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { D, problems, progressAt } from './round-helpers.ts';

const course = loadCourseFromDisk();

describe('rounds of word lessons', () => {
  it('every word a unit teaches belongs to one of its word lessons', () => {
    for (const unit of course.units) {
      const shared = unit.lessons.flatMap((l) => lessonWords(course, unit, l));
      const own = Object.keys(unit.glossary).map(glossKey).filter((k) => course.glossary.get(k)!.unit === unit.id);
      expect([...shared].sort(), unit.id).toEqual([...new Set(own)].sort());
    }
  });

  it('recall rounds are well formed and leave no word out', () => {
    const failures: string[] = [];
    for (const [u, unit] of course.units.entries()) {
      let base = emptyProgress(D);
      const asked = new Set<string>();
      for (const [i, lesson] of unit.lessons.entries()) {
        if (lesson.kind === 'parts') {
          for (let round = 2; round <= goldRounds(lesson); round++) {
            const s = roundSession(course, unit, lesson, progressAt(lesson.id, round - 1, base), D, seeded(u * 100 + i * 10 + round));
            expect(s.round).toBe(round);
            if (s.steps.length < 9 || s.steps.length > 18) failures.push(`${lesson.id} round ${round}: ${s.steps.length} exercises`);
            if (new Set(s.steps.map((x) => x.key)).size !== s.steps.length) failures.push(`${lesson.id} round ${round}: repeated keys`);
            for (const st of s.steps) {
              failures.push(...problems(st).map((p) => `${lesson.id} round ${round} ${st.ex.type}: ${p}: ${JSON.stringify(st.ex).slice(0, 160)}`));
              if (round === 2 && st.recall) st.targets.filter(isWordItem).forEach((t) => asked.add(itemKey(t)));
            }
          }
        }
        base = progressAt(lesson.id, requiredRounds(lesson), base);
      }
      const missed = unit.lessons.flatMap((l) => lessonWords(course, unit, l)).filter((k) => !asked.has(k));
      if (missed.length) failures.push(`${unit.id}: never asked in round 2: ${missed.join(', ')}`);
    }
    expect(failures.slice(0, 40)).toEqual([]);
  }, 60_000);

  it('words come back on many different days just by following the path', () => {
    // Four sessions a day, 85% right, without ever opening the Review tab.
    const rng = seeded(7);
    let p = emptyProgress(D);
    let day = D;
    let done = 0;
    const days = new Map<string, Set<string>>();
    const units = course.units.slice(0, 14);
    const small = { ...course, units };
    for (;;) {
      const node = pathNodes(small, p).find((n) => n.state === 'current');
      if (!node) break;
      if (node.kind === 'lesson') {
        const s = roundSession(small, node.unit, node.lesson, p, day, rng);
        const items = new Map<string, Recall>();
        for (const st of s.steps) {
          const ok = rng() < 0.85;
          for (const t of st.targets) {
            items.set(t, combine(items.get(t), ok ? 'built' : 'missed'));
            days.set(t, (days.get(t) ?? new Set()).add(day));
          }
        }
        p = finishLesson(p, { lessonId: node.lesson.id, xp: 10, accuracy: 90, items: [...items].map(([id, how]) => ({ id, how })) }, day);
      } else if (node.kind === 'review') {
        for (const st of unitReviewSession(small, node.unit, rng, p).steps) {
          const ok = rng() < 0.85;
          p = answerReview(p, st.targets.map((id) => ({ id, how: ok ? 'built' : 'missed' })), ok, day);
          for (const t of st.targets) days.set(t, (days.get(t) ?? new Set()).add(day));
        }
        p = { ...p, units: { ...p.units, [node.unit.id]: { done: day } } };
      } else p = { ...p, checkpoints: { ...p.checkpoints, [node.unit.id]: day } };
      if (++done % 4 === 0) day = keyOfDay(dayNumber(day) + 1);
    }
    const early = units.slice(0, 8).flatMap((u) => u.lessons.flatMap((l) => lessonWords(small, u, l)));
    const counts = early.map((k) => days.get(`w:${k}`)?.size ?? 0).sort((a, b) => a - b);
    if (process.env.SHOW) console.log(early.filter((k) => (days.get(`w:${k}`)?.size ?? 0) < 3).map((k) => `${k}(${days.get(`w:${k}`)?.size ?? 0})`).join(' '));
    if (process.env.SHOW) console.log('days per word: min', counts[0], 'p10', counts[Math.floor(counts.length / 10)], 'median', counts[counts.length >> 1], 'words', counts.length, 'sessions', done);
    expect(counts[0]).toBeGreaterThanOrEqual(2);
    expect(counts[Math.floor(counts.length / 10)]).toBeGreaterThanOrEqual(3);
  }, 60_000);
});

describe('the second round', () => {
  const lessons = course.units.flatMap((unit) => unit.lessons.filter((l) => l.kind === 'parts').map((lesson) => ({ unit, lesson }))).filter((_, i) => i % 9 === 0);
  const take = (unit: (typeof course.units)[number], lesson: (typeof unit.lessons)[number], aced: boolean, seed: number) => {
    const before = unit.lessons.slice(0, unit.lessons.indexOf(lesson)).reduce((p, l) => progressAt(l.id, 2, p), emptyProgress(D));
    const base = progressAt(lesson.id, 1, before);
    if (aced) base.lessons[lesson.id].aced = true;
    return roundSession(course, unit, lesson, base, D, seeded(seed));
  };

  it('is written: hardly anything is picked or matched', () => {
    const steps = lessons.flatMap(({ unit, lesson }, i) => take(unit, lesson, false, i).steps);
    const picked = steps.filter(({ ex }) => ['choice', 'match', 'dialogue', 'aspect'].includes(ex.type) || (ex.type === 'fill' && ex.options) || (ex.type === 'listen' && ex.answer === 'pick'));
    expect(picked.length / steps.length).toBeLessThan(0.05);
  });

  it('is a short one after a first round without mistakes or help', () => {
    const failures: string[] = [];
    let [long, short] = [0, 0];
    for (const [i, { unit, lesson }] of lessons.entries()) {
      const s = take(unit, lesson, true, i);
      expect(s.round).toBe(2);
      expect(s.quick).toBe(true);
      failures.push(...s.steps.flatMap(problems).map((p) => `${lesson.id}: ${p}`));
      if (s.steps.length < 5 || s.steps.length > 12) failures.push(`${lesson.id}: ${s.steps.length} exercises`);
      if (!s.steps.some((st) => !st.recall && isTranslation(st.ex))) failures.push(`${lesson.id}: no sentence to write`);
      if (s.steps.some((st) => st.ex.type === 'match')) failures.push(`${lesson.id}: pairs`);
      short += s.steps.length;
      long += take(unit, lesson, false, i).steps.length;
    }
    expect(failures).toEqual([]);
    expect(short / long).toBeLessThan(0.7);
  });

  it('is the full one for progress saved before, and the gold round is never short', () => {
    const { unit, lesson } = lessons[3];
    expect(take(unit, lesson, false, 1).quick).toBeUndefined();
    const twice = progressAt(lesson.id, 2, emptyProgress(D));
    twice.lessons[lesson.id].aced = true;
    expect(roundSession(course, unit, lesson, twice, D, seeded(1)).quick).toBeUndefined();
  });

  it('asks for a word of the reply, after the line it answers', () => {
    const replies = lessons.flatMap(({ unit, lesson }, i) => take(unit, lesson, false, i).steps).filter((s) => s.answers);
    expect(replies.length).toBeGreaterThan(20);
    for (const { ex, answers } of replies) {
      if (ex.type !== 'fill') throw new Error('not a gap');
      expect(ex.translation).toMatch(/^Missing: “.+”$/);
      expect(ex.options).toBeUndefined();
      expect(answers!.line).toBeTruthy();
      // A name has no meaning to ask for.
      expect(Object.values(course.characters).map((c) => c.name)).not.toContain(ex.accepted[0]);
    }
  });
});
