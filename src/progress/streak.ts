// Streak: consecutive days with at least one lesson or review. Today counts once
// you practise; until then the streak from yesterday still stands.
import { dayNumber } from './dates.ts';

export function streak(activeDays: Iterable<string>, today: string): number {
  const days = new Set([...activeDays].map((k) => dayNumber(k)));
  const t = dayNumber(today);
  const start = days.has(t) ? t : days.has(t - 1) ? t - 1 : null;
  if (start === null) return 0;
  let n = 0;
  while (days.has(start - n)) n++;
  return n;
}

/** Whether the learner has practised today. */
export function practisedToday(activeDays: Iterable<string>, today: string): boolean {
  return new Set(activeDays).has(today);
}
