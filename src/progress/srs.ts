// Spaced repetition, a simplified SM-2 (as in Anki): every word, chunk and grammar
// pattern is a card with an interval and an ease. Right answers push the next
// review further out; a mistake brings the card back today and lowers its ease.
// Answers are right or wrong (no self-rating), which suits typed and picked answers.

export interface Card {
  /** Day number when it is next due. */
  due: number;
  /** Days between the last two reviews; 0 after a mistake. */
  interval: number;
  /** Growth factor for the interval (1.3–2.5+). */
  ease: number;
  /** Right answers in a row. */
  reps: number;
  /** Times it was forgotten. */
  lapses: number;
  /** Day number of the last answer. */
  last: number;
}

const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_INTERVAL = 365;

/** A card met for the first time in a lesson: first review tomorrow. */
export function introduce(today: number, opts: { known?: boolean; missed?: boolean } = {}): Card {
  if (opts.missed) return { due: today, interval: 0, ease: START_EASE - 0.2, reps: 0, lapses: 1, last: today };
  const interval = opts.known ? 4 : 1;
  return { due: today + interval, interval, ease: START_EASE, reps: 1, lapses: 0, last: today };
}

export function isDue(card: Card, today: number): boolean {
  return card.due <= today;
}

/** Schedules the card after an answer. */
export function grade(card: Card, correct: boolean, today: number): Card {
  if (!correct) {
    return {
      due: today,
      interval: 0,
      ease: Math.max(MIN_EASE, card.ease - 0.2),
      reps: 0,
      lapses: card.lapses + 1,
      last: today,
    };
  }
  // Practised before it was due (extra practice): keep the schedule as it is.
  if (card.due > today) return { ...card, last: today };

  const reps = card.reps + 1;
  let interval: number;
  if (card.interval === 0) interval = 1;
  else if (reps <= 2) interval = Math.max(3, card.interval + 1);
  else {
    // Late reviews still count: remembering after a longer gap earns a longer interval.
    const elapsed = Math.max(card.interval, today - card.last);
    interval = Math.round(elapsed * card.ease);
  }
  interval = Math.min(MAX_INTERVAL, Math.max(interval, card.interval + 1));
  return { due: today + interval, interval, ease: card.ease, reps, lapses: card.lapses, last: today };
}

/** Lower is weaker: used to pick "weak items". */
export function weakness(card: Card): number {
  return card.ease - card.lapses * 0.1 + Math.min(card.interval, 30) / 100;
}

export function isWeak(card: Card): boolean {
  return card.lapses > 0 || card.ease < START_EASE - 0.15;
}
