// Everything the app remembers about the learner, as one plain object, plus the pure
// functions that update it. Saved by store.ts; exported and imported as JSON.
import { z } from 'zod';
import { dayNumber } from './dates.ts';
import { grade, introduce, isDue, type Card, type Recall } from './srs.ts';
import { streak } from './streak.ts';

const CardSchema = z.object({
  due: z.number(),
  interval: z.number(),
  ease: z.number(),
  reps: z.number(),
  lapses: z.number(),
  last: z.number(),
  made: z.number().optional(),
  typed: z.number().optional(),
  kept: z.number().optional(),
  said: z.string().optional(),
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
  /** Stays 1: an older version of the app can still read the file. What was added since is optional. */
  version: z.literal(1),
  /** Which additions the saved data has been brought up to (see `upgrade`). */
  upgraded: z.number().optional(),
  /** Day the learner started. */
  started: z.string(),
  xp: z.number(),
  lessons: z.record(z.string(), z.object({ first: z.string(), last: z.string(), times: z.number(), best: z.number(), aced: z.boolean().optional() })),
  units: z.record(z.string(), z.object({ done: z.string(), testedOut: z.boolean().optional() })),
  /** Section checkpoints passed, by the unit that closes the section. */
  checkpoints: z.record(z.string(), z.string()).default({}),
  days: z.record(z.string(), z.object({ xp: z.number(), lessons: z.number(), reviews: z.number(), answers: z.number().optional() })),
  /** Spaced-repetition cards: "w:<word or chunk>" and "g:<grammar card id>". */
  cards: z.record(z.string(), CardSchema),
  grammarSeen: z.array(z.string()),
  /** Words already shown in yellow that have no card yet: a lesson left halfway (see firstseen.ts). */
  seen: z.array(z.string()).optional(),
  reviewStats: z.object({ answered: z.number(), correct: z.number() }),
  reports: z.array(ReportSchema),
});

export type Progress = z.infer<typeof ProgressSchema>;
export type Report = z.infer<typeof ReportSchema>;

export const wordItem = (key: string) => `w:${key}`;
export const grammarItem = (id: string) => `g:${id}`;
export const isWordItem = (id: string) => id.startsWith('w:');
export const itemKey = (id: string) => id.slice(2);

/**
 * 2: cards count how often a word was produced (`made`).
 * 3: long opening conversations are told in two or three lessons: a1-02-l1, then a1-02-l1b.
 */
export const UPGRADE = 3;

/** The units whose first lesson was divided on 27 December 2026. Not the place for later changes. */
export const DIVIDED = [
  'a1-01 a1-02 a1-03 a1-06 a1-07 a1-08 a1-10 a1-11 a1-13 a1-14 a1-15 a1-16 a1-28 a1-35 a1-38 a1-41 a2-15 a2-23',
  'a2-32 a2-49 b1-20 b1-52 b2-01 b2-03 b2-04 b2-06 b2-08 b2-09 b2-10 b2-12 b2-16 b2-19 b2-22 b2-23 b2-25 b2-33',
  'b2-44',
].join(' ').split(' ');

/** Brings older saved progress up to date. Nothing is lost: due dates, intervals and everything else stay as they are. */
export function upgrade(p: Progress): Progress {
  const from = p.upgraded ?? 1;
  if (from >= UPGRADE) return p;
  // Forgotten once, but right four times in a row since: that word is strong again.
  const cards = Object.fromEntries(Object.entries(p.cards).map(([id, c]) => [id, c.made === undefined ? { ...c, made: c.lapses > 0 && c.reps >= 4 ? 2 : 0 } : c]));
  // Whoever did the whole conversation did both halves of it.
  const lessons = { ...p.lessons };
  for (const id of DIVIDED) {
    const whole = lessons[`${id}-l1`];
    if (!whole) continue;
    lessons[`${id}-l1b`] ??= { ...whole };
    if (id === 'b2-01') lessons[`${id}-l1c`] ??= { ...whole };
  }
  return { ...p, cards, lessons, upgraded: UPGRADE };
}

export function emptyProgress(today: string): Progress {
  return {
    version: 1,
    upgraded: UPGRADE,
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

/** What the first attempts showed about one word or pattern (see evidence.ts). */
export interface ItemResult {
  id: string;
  how: Recall;
  /** The sentence it stood in (`markOfStep`). */
  said?: string;
}

function applyResults(cards: Progress['cards'], items: readonly ItemResult[], t: number): Progress['cards'] {
  const out = { ...cards };
  for (const { id, how, said } of items) {
    const before = out[id];
    if (before) out[id] = grade(before, how, t);
    else if (how !== 'related') out[id] = introduce(t, { how }); // a form never met stays unmet
    if (said && out[id] !== before) out[id] = { ...out[id], said };
  }
  return out;
}

function logDay(p: Progress, today: string, add: { xp?: number; lessons?: number; reviews?: number; answers?: number }): Progress['days'] {
  const d = p.days[today] ?? { xp: 0, lessons: 0, reviews: 0 };
  return {
    ...p.days,
    [today]: {
      xp: d.xp + (add.xp ?? 0),
      lessons: d.lessons + (add.lessons ?? 0),
      reviews: d.reviews + (add.reviews ?? 0),
      answers: (d.answers ?? 0) + (add.answers ?? 0),
    },
  };
}

/** A lesson was finished: new words and patterns enter review, the rest are graded. */
export function finishLesson(
  p: Progress,
  r: { lessonId: string; xp: number; accuracy: number; items: ItemResult[]; aced?: boolean },
  today: string,
): Progress {
  const cards = applyResults(p.cards, r.items, dayNumber(today));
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
        ...((r.aced || prev?.aced) && { aced: true }),
      },
    },
    days: logDay(p, today, { xp: r.xp, lessons: 1 }),
  };
}

/** What a jump-ahead test showed, once it is passed. */
export function recordItems(p: Progress, items: readonly ItemResult[], today: string): Progress {
  return { ...p, cards: applyResults(p.cards, items, dayNumber(today)) };
}

/** One answer in a review session: what it showed, and whether it was right without help. */
export function answerReview(p: Progress, items: readonly ItemResult[], correct: boolean, today: string): Progress {
  return {
    ...p,
    cards: applyResults(p.cards, items, dayNumber(today)),
    days: logDay(p, today, { answers: 1 }),
    reviewStats: { answered: p.reviewStats.answered + 1, correct: p.reviewStats.correct + (correct ? 1 : 0) },
  };
}

export function finishReview(p: Progress, xp: number, today: string): Progress {
  return { ...p, xp: p.xp + xp, days: logDay(p, today, { xp, reviews: 1 }) };
}

/**
 * A unit review was passed (or a unit tested out): the unit, its lessons and its
 * items count as done. The words of units jumped over were never practised here, so they come
 * up for review soon, spread over a month instead of all on one day.
 */
export function completeUnit(
  p: Progress,
  u: { unitId: string; lessonIds: string[]; itemIds: string[]; testedOut?: boolean },
  today: string,
): Progress {
  const t = dayNumber(today);
  const cards = { ...p.cards };
  u.itemIds.forEach((id, i) => {
    cards[id] ??= introduce(t, { known: u.testedOut ? 2 + ((i * 11) % 29) : 4 });
  });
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

/** These words have been shown in yellow. Those with a card need no remembering here. */
export function markSeen(p: Progress, keys: readonly string[]): Progress {
  return { ...p, seen: [...new Set([...(p.seen ?? []), ...keys])].filter((k) => !p.cards[wordItem(k)]) };
}

export function addReport(p: Progress, report: Report): Progress {
  // The same answer to the same exercise is one report, however often it is given.
  if (report.answer && p.reports.some((r) => r.where === report.where && r.answer === report.answer && r.note === report.note)) return p;
  return { ...p, reports: [...p.reports, report] };
}

export function clearReports(p: Progress): Progress {
  return { ...p, reports: [] };
}

// ---------- Derived numbers ----------

/** Exercises of review that keep up with a normal pace: two short sessions. */
export const DAILY_REVIEW = 24;

/** What is left of today's reviews: never more than fits in a day, however much is waiting. A few short of the end is done. */
export function reviewsLeft(p: Progress, today: string, due: number): number {
  const answered = p.days[today]?.answers ?? 0;
  return DAILY_REVIEW - answered < 6 ? 0 : Math.min(due, DAILY_REVIEW - answered);
}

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
  const due = dueItems(p, today, can).length;
  return {
    streak: streak(days, today),
    xp: p.xp,
    xpToday: p.days[today]?.xp ?? 0,
    practisedToday: days.includes(today),
    itemsMet: Object.keys(p.cards).filter(isWordItem).length,
    lessonsDone: Object.keys(p.lessons).length,
    unitsDone: Object.keys(p.units).length,
    reviewAccuracy: p.reviewStats.answered ? Math.round((p.reviewStats.correct / p.reviewStats.answered) * 100) : null,
    due,
    reviewsLeft: reviewsLeft(p, today, due),
  };
}

export type { Card };
