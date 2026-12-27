// Spaced repetition, a simplified SM-2 (as in Anki): every word, chunk and grammar
// pattern is a card with an interval and an ease. How far out the next review goes
// depends on what the learner showed: writing a word unaided is worth more than
// recognising it, and a word looked up is not known yet.

export interface Card {
  /** Day number when it is next due. */
  due: number;
  /** Days it is believed to be remembered for; 0 after a mistake. */
  interval: number;
  /** Growth factor for the interval (1.3–2.5). */
  ease: number;
  /** Right answers in a row. */
  reps: number;
  /** Times it was forgotten. */
  lapses: number;
  /** Day number of the last answer. */
  last: number;
  /** Times it was produced since it was last forgotten, on different days: 1 written unaided, ½ put together. */
  made?: number;
  /** Different days it was written from memory, since it was last forgotten. */
  typed?: number;
  /** Longest it went unasked, in days, and was still written from memory, since it was last forgotten. */
  kept?: number;
  /** Mark of the sentence it was last practised in: the next review takes another. Says nothing about how well it is known. */
  said?: string;
}

/** What one answer shows about one word, from least to most. */
export type Recall =
  | 'missed' // got wrong
  | 'helped' // right after looking it up
  | 'seen' // only there: says nothing
  | 'related' // another form of it was written: šumu says something about šuma
  | 'recognised' // picked or matched
  | 'built' // put together from tiles, written down by ear, translated into English
  | 'recalled'; // written in Serbian from memory

const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_INTERVAL = 365;
/** Picking an answer proves little: it can't push a review further away than this (days). */
export const RECOGNISED_MAX = 7;
export const BUILT_MAX = 21;
/** A forgotten word is weak until it has been produced this often again. */
const STRONG_AGAIN = 2;

const produced = (how: Recall) => (how === 'recalled' ? 1 : how === 'built' ? 0.5 : 0);

/** A card met for the first time in a lesson: first review tomorrow. `known`: tested out, first review after that many days. */
export function introduce(today: number, opts: { how?: Recall; known?: number } = {}): Card {
  if (opts.how === 'missed') return { due: today, interval: 0, ease: START_EASE - 0.2, reps: 0, lapses: 1, last: today, made: 0, typed: 0, kept: 0 };
  const interval = opts.known ?? 1;
  return { due: today + interval, interval, ease: START_EASE, reps: 1, lapses: 0, last: today, made: produced(opts.how ?? 'seen'), typed: opts.how === 'recalled' ? 1 : 0, kept: 0 };
}

export function isDue(card: Card, today: number): boolean {
  return card.due <= today;
}

/** Schedules the card after an answer. */
export function grade(card: Card, how: Recall, today: number): Card {
  if (how === 'seen') return card;
  if (how === 'related') {
    // The word is alive in memory: this form can wait as long as it did, but earns nothing. Weak ones have to be written themselves.
    if (card.due > today || card.interval === 0 || isWeak(card)) return card;
    return { ...card, due: today + card.interval, last: today };
  }
  if (how === 'missed') {
    // Wrong twice on the same day is one thing forgotten, not two.
    const again = card.interval === 0 && card.last === today && card.lapses > 0;
    return {
      due: today,
      interval: 0,
      ease: again ? card.ease : Math.max(MIN_EASE, card.ease - 0.2),
      reps: 0,
      lapses: card.lapses + (again ? 0 : 1),
      last: today,
      made: 0,
      typed: 0,
      kept: 0,
    };
  }
  if (how === 'helped') {
    if (card.due > today) return card;
    return { ...card, due: today + 1, interval: Math.max(1, Math.round(card.interval / 2)), last: today, kept: 0 };
  }

  const made = (card.made ?? 0) + (card.last < today ? produced(how) : 0);
  const wrote = how === 'recalled' && card.last < today;
  const typed = (card.typed ?? 0) + (wrote ? 1 : 0);
  const kept = Math.max(card.kept ?? 0, wrote ? today - card.last : 0);
  // Practised before it was due (extra practice): keep the schedule as it is.
  if (card.due > today) return { ...card, last: today, made, typed, kept };

  const reps = card.reps + 1;
  // Late reviews still count: remembering after a longer gap earns a longer interval.
  const elapsed = Math.max(card.interval, today - card.last);
  let grown: number;
  if (reps <= 2) grown = Math.max(card.interval === 0 ? 1 : 3, elapsed);
  else grown = Math.round(elapsed * card.ease);
  grown = Math.min(MAX_INTERVAL, Math.max(grown, card.interval + 1));
  if (how === 'recalled') {
    return { ...card, due: today + grown, interval: grown, ease: Math.min(START_EASE, card.ease + 0.05), reps, last: today, made, typed, kept };
  }
  // Weaker evidence can't take a card past its limit. What was earned by writing the word stays earned,
  // but it is asked again sooner.
  const limit = how === 'built' ? BUILT_MAX : RECOGNISED_MAX;
  const interval = Math.max(card.interval, Math.min(grown, limit));
  const wait = Math.min(interval, Math.max(limit, Math.round(card.interval / 2)));
  return { ...card, due: today + wait, interval, reps, last: today, made, typed, kept };
}

/** Lower is weaker: used to pick "weak items". */
export function weakness(card: Card): number {
  return card.ease - card.lapses * 0.1 + Math.min(card.interval, 30) / 100 + (card.made ?? 0) / 2;
}

/** Forgotten, and not yet produced often enough since. */
export function isWeak(card: Card): boolean {
  return card.lapses > 0 && (card.made ?? 0) < STRONG_AGAIN;
}

/** Mastered: written from memory on so many days, once after so many days without it. */
const MASTERED = { days: 2, kept: 21 };

export type Mastery = 'seen' | 'learning' | 'mastered';

/** Seen: met, not yet remembered. Learning: produced or remembered. A forgotten word starts again. */
export function mastery(card: Card): Mastery {
  if ((card.typed ?? 0) >= MASTERED.days && (card.kept ?? 0) >= MASTERED.kept) return 'mastered';
  return (card.made ?? 0) > 0 || card.reps >= 2 ? 'learning' : 'seen';
}

/** How likely it still is to be remembered, by the usual forgetting curve: 90% on the day it is due. */
export function retrievability(card: Card, today: number): number {
  return 0.9 ** (Math.max(0, today - card.last) / Math.max(1, card.interval));
}
