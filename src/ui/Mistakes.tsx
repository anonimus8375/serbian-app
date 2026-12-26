import type { MistakeNote } from '../engine/explain.ts';
import { RichText } from './GrammarCardView.tsx';
import { Icon } from './Icon.tsx';

interface Props {
  notes: readonly MistakeNote[];
  onCard: (id: string) => void;
  titleOf: (id: string) => string;
}

/** What was wrong, word by word, why, and the grammar card that explains it. */
export function Mistakes({ notes, onCard, titleOf }: Props) {
  if (!notes.length) return null;
  return (
    <ul className="mistakes">
      {notes.map((n, i) => (
        <li key={i}>
          {n.wrong && n.right && (
            <p className="mistake-pair" lang="sr-Latn">
              <s>{n.wrong}</s>
              <span aria-label="should be"> → </span>
              <strong>{n.right}</strong>
            </p>
          )}
          {n.text && (
            <p className="mistake-why">
              <RichText text={n.text} />
            </p>
          )}
          {/* The same card once, under the last word it explains. */}
          {n.card && !notes.slice(i + 1).some((m) => m.card === n.card) && (
            <button className="mistake-card" onClick={() => onCard(n.card!)}>
              <Icon name="book" size={20} />
              <span>{titleOf(n.card)}</span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
