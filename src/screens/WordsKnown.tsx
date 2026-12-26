import type { Tally } from '../engine/mastery.ts';

const LEVELS = [
  { id: 'seen', label: 'Seen', what: 'Met in a lesson, not yet remembered.' },
  { id: 'learning', label: 'Learning', what: 'You have used or remembered it.' },
  { id: 'mastered', label: 'Mastered', what: 'Written from memory on two different days, once after three weeks without it.' },
] as const;

/** How many of the words met are really known. */
export function WordsKnown({ words, phrases }: { words: Tally; phrases: Tally }) {
  const met = phrases.seen + phrases.learning + phrases.mastered;
  return (
    <div className="card words-known">
      <div className="words-bar" aria-hidden="true">
        {LEVELS.map((l) => words[l.id] > 0 && <span key={l.id} className={`is-${l.id}`} style={{ flexGrow: words[l.id] }} />)}
      </div>
      <dl>
        {LEVELS.map((l) => (
          <div key={l.id}>
            <dt>
              <span className={`words-dot is-${l.id}`} aria-hidden="true" />
              {l.label}
            </dt>
            <dd>{words[l.id]}</dd>
            <dd className="muted">{l.what}</dd>
          </div>
        ))}
      </dl>
      <p className="muted small">
        {met > 0 ? `And ${met} ${met === 1 ? 'phrase' : 'phrases'}, ${phrases.mastered} mastered. ` : ''}
        All the forms of a word count as one word. A word you forget starts again.
      </p>
    </div>
  );
}
