// Takes every round of every word lesson: the right answers are accepted, no exercise is
// malformed, and together the second rounds ask for every word the course teaches.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { glossKey } from '../src/engine/gloss.ts';
import { seeded } from '../src/engine/random.ts';
import { goldRounds, isTranslation, lessonWords, requiredRounds, sentenceOf, TRANSLATIONS } from '../src/engine/rounds.ts';
import { roundSession, unitReviewSession, type SessionStep } from '../src/engine/session.ts';
import { answerReview, emptyProgress, finishLesson, itemKey, isWordItem, type Progress } from '../src/progress/progress.ts';
import { dayNumber, keyOfDay } from '../src/progress/dates.ts';
import { pathNodes } from '../src/engine/path.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const D = '2026-12-22';

function problems(s: SessionStep): string[] {
  const { ex } = s;
  const out: string[] = [];
  if (s.meet) return out; // cards to read, nothing to answer
  const answer = right(ex);
  if (answer !== null && !evaluate(ex, answer).correct) out.push(`"${answer}" rejected`);
  if (ex.type === 'choice') {
    if (new Set(ex.options).size !== ex.options.length) out.push('duplicate options');
    if (s.recall && ex.options.length < 3) out.push('too few options');
  }
  if (ex.type === 'match') {
    if (new Set(ex.pairs.map((p) => p[0])).size !== ex.pairs.length || new Set(ex.pairs.map((p) => p[1])).size !== ex.pairs.length) out.push('ambiguous pairs');
  }
  if (ex.type === 'fill' && (ex.text.match(/___/g)?.length !== 1 || !ex.translation)) out.push('bad gap');
  return out;
}

function right(ex: Exercise): string | null {
  switch (ex.type) {
    case 'dialogue':
    case 'aspect':
    case 'choice':
      return ex.options[ex.correct];
    case 'tiles':
    case 'type':
    case 'fill':
      return ex.accepted[0];
    case 'listen':
      return ex.text;
    default:
      return null;
  }
}

/** Progress of somebody who has done every lesson up to this one, `times` rounds of it. */
function progressAt(lessonId: string, times: number, base: Progress): Progress {
  return { ...base, lessons: { ...base.lessons, [lessonId]: { first: D, last: D, times, best: 100 } } };
}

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

  it('every round has whole sentences to translate', () => {
    const bad: string[] = [];
    const few = new Set<string>(); // greetings, yes and no, numbers: hardly any sentences
    for (const [u, unit] of course.units.entries()) {
      for (const lesson of unit.lessons.filter((l) => l.kind === 'parts')) {
        for (let round = 1; round <= goldRounds(lesson); round++) {
          const s = roundSession(course, unit, lesson, progressAt(lesson.id, round - 1, emptyProgress(D)), D, seeded(u * 10 + round));
          const own = s.steps.filter((st) => !st.recycled && !st.recall && isTranslation(st.ex));
          bad.push(...s.steps.flatMap(problems).map((p) => `${lesson.id} round ${round}: ${p}`));
          const different = new Set(own.map((st) => sentenceOf(st.ex))).size;
          if (!different) bad.push(`${lesson.id} round ${round}: nothing to translate (${lesson.title})`);
          if (different < TRANSLATIONS) few.add(lesson.id);
        }
      }
    }
    expect(bad).toEqual([]);
    expect(few.size, [...few].join(' ')).toBeLessThanOrEqual(12);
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
        const items = new Map<string, boolean>();
        for (const st of s.steps) {
          const ok = rng() < 0.85;
          for (const t of st.targets) {
            items.set(t, (items.get(t) ?? true) && ok);
            days.set(t, (days.get(t) ?? new Set()).add(day));
          }
        }
        p = finishLesson(p, { lessonId: node.lesson.id, xp: 10, accuracy: 90, items: [...items].map(([id, correct]) => ({ id, correct })) }, day);
      } else if (node.kind === 'review') {
        for (const st of unitReviewSession(small, node.unit, rng, p).steps) {
          p = answerReview(p, st.targets, rng() < 0.85, day);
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
