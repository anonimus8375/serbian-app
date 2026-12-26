// Everything the app remembers about the learner, as one plain object, plus the pure
// functions that update it. Saved by store.ts; exported and imported as JSON.
import { z } from 'zod';
import { dayNumber } from './dates.ts';
import { grade, introduce, isDue, type Card } from './srs.ts';
import { streak } from './streak.ts';

const CardSchema = z.object({
  due: z.number(),
  interval: z.number(),
  ease: z.number(),
  reps: z.number(),
  lapses: z.number(),
  last: z.number(),
});

const ReportSchema = z.object({
  at: z.string(),
  where: z.string(),
  /** Snapshot of the exercise, so the report still makes sense after content changes. */
  exercise: z.unknown(),
  answer: z.string().optional(),
  note: z.string(),
});

export const ProgressSchema = z.object({
  version: z.literal(1),
  /** Day the learner started. */
  started: z.string(),
  xp: z.number(),
  lessons: z.record(z.string(), z.object({ first: z.string(), last: z.string(), times: z.number(), best: z.number() })),
  units: z.record(z.string(), z.object({ done: z.string(), testedOut: z.boolean().optional() })),
  /** Section checkpoints passed, by the unit that closes the section. */
  checkpoints: z.record(z.string(), z.string()).default({}),
  days: z.record(z.string(), z.object({ xp: z.number(), lessons: z.number(), reviews: z.number() })),
  /** Spaced-repetition cards: "w:<word or chunk>" and "g:<grammar card id>". */
  cards: z.record(z.string(), CardSchema),
  grammarSeen: z.array(z.string()),
  reviewStats: z.object({ answered: z.number(), correct: z.number() }),
  reports: z.array(ReportSchema),
});

export type Progress = z.infer<typeof ProgressSchema>;
export type Report = z.infer<typeof ReportSchema>;

export const wordItem = (key: string) => `w:${key}`;
export const grammarItem = (id: string) => `g:${id}`;
export const isWordItem = (id: string) => id.startsWith('w:');
export const itemKey = (id: string) => id.slice(2);

export function emptyProgress(today: string): Progress {
  return {
    version: 1,
    started: today,
    xp: 0,
    lessons: {},
    units: {},
    checkpoints: {},
    days: {},
    cards: {},
    grammarSeen: [],
    reviewStats: { answered: 0, correct: 0 },
    reports: [],
  };
}

export interface ItemResult {
  id: string;
  /** Right at the first attempt. */
  correct: boolean;
}

function logDay(p: Progress, today: string, add: { xp?: number; lessons?: number; reviews?: number }): Progress['days'] {
  const d = p.days[today] ?? { xp: 0, lessons: 0, reviews: 0 };
  return {
    ...p.days,
    [today]: { xp: d.xp + (add.xp ?? 0), lessons: d.lessons + (add.lessons ?? 0), reviews: d.reviews + (add.reviews ?? 0) },
  };
}

/** A lesson was finished: new words and patterns enter review, the rest are graded. */
export function finishLesson(
  p: Progress,
  r: { lessonId: string; xp: number; accuracy: number; items: ItemResult[] },
  today: string,
): Progress {
  const t = dayNumber(today);
  const cards = { ...p.cards };
  for (const item of r.items) {
    const card = cards[item.id];
    cards[item.id] = card ? grade(card, item.correct, t) : introduce(t, { missed: !item.correct });
  }
  const prev = p.lessons[r.lessonId];
  return {
    ...p,
    xp: p.xp + r.xp,
    cards,
    lessons: {
      ...p.lessons,
      [r.lessonId]: {
        first: prev?.first ?? today,
        last: today,
        times: (prev?.times ?? 0) + 1,
        best: Math.max(prev?.best ?? 0, r.accuracy),
      },
    },
    days: logDay(p, today, { xp: r.xp, lessons: 1 }),
  };
}

/** One answer in a review session, for the items the exercise was chosen for. */
export function answerReview(p: Progress, itemIds: string[], correct: boolean, today: string): Progress {
  const t = dayNumber(today);
  const cards = { ...p.cards };
  for (const id of itemIds) {
    const card = cards[id];
    cards[id] = card ? grade(card, correct, t) : introduce(t, { missed: !correct });
  }
  return {
    ...p,
    cards,
    reviewStats: { answered: p.reviewStats.answered + 1, correct: p.reviewStats.correct + (correct ? 1 : 0) },
  };
}

export function finishReview(p: Progress, xp: number, today: string): Progress {
  return { ...p, xp: p.xp + xp, days: logDay(p, today, { xp, reviews: 1 }) };
}

/**
 * A unit review was passed (or a unit tested out): the unit, its lessons and its
 * items count as done. Tested-out items start with a longer first interval.
 */
export function completeUnit(
  p: Progress,
  u: { unitId: string; lessonIds: string[]; itemIds: string[]; testedOut?: boolean },
  today: string,
): Progress {
  const t = dayNumber(today);
  const cards = { ...p.cards };
  for (const id of u.itemIds) cards[id] ??= introduce(t, { known: true });
  const lessons = { ...p.lessons };
  for (const id of u.lessonIds) lessons[id] ??= { first: today, last: today, times: 0, best: 0 };
  return {
    ...p,
    cards,
    lessons,
    units: { ...p.units, [u.unitId]: p.units[u.unitId] ?? { done: today, testedOut: u.testedOut || undefined } },
  };
}

export function passCheckpoint(p: Progress, unitId: string, today: string): Progress {
  return p.checkpoints[unitId] ? p : { ...p, checkpoints: { ...p.checkpoints, [unitId]: today } };
}

export function markGrammarSeen(p: Progress, id: string): Progress {
  return p.grammarSeen.includes(id) ? p : { ...p, grammarSeen: [...p.grammarSeen, id] };
}

export function addReport(p: Progress, report: Report): Progress {
  // The same answer to the same exercise is one question for the reviewer, however often it is given.
  if (report.answer && p.reports.some((r) => r.where === report.where && r.answer === report.answer && r.note === report.note)) return p;
  return { ...p, reports: [...p.reports, report] };
}

export function clearReports(p: Progress): Progress {
  return { ...p, reports: [] };
}

// ---------- Derived numbers ----------

/** What is due today; `can` leaves out items that cannot come up in a review (see `reviewable`). */
export function dueItems(p: Progress, today: string, can: (id: string) => boolean = () => true): string[] {
  const t = dayNumber(today);
  return Object.entries(p.cards)
    .filter(([id, c]) => isDue(c, t) && can(id))
    .sort(([, a], [, b]) => a.due - b.due)
    .map(([id]) => id);
}

export function stats(p: Progress, today: string, can?: (id: string) => boolean) {
  const days = Object.keys(p.days).filter((k) => p.days[k].lessons + p.days[k].reviews > 0);
  return {
    streak: streak(days, today),
    xp: p.xp,
    xpToday: p.days[today]?.xp ?? 0,
    practisedToday: days.includes(today),
    wordsLearned: Object.keys(p.cards).filter(isWordItem).length,
    lessonsDone: Object.keys(p.lessons).length,
    unitsDone: Object.keys(p.units).length,
    reviewAccuracy: p.reviewStats.answered ? Math.round((p.reviewStats.correct / p.reviewStats.answered) * 100) : null,
    due: dueItems(p, today, can).length,
  };
}

export type { Card };
