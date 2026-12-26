import type { ReactNode } from 'react';
import type { GrammarCard } from '../content/schema.ts';
import { SpeakButton } from '../exercises/SpeakButton.tsx';
import { Icon } from './Icon.tsx';

/** Text with *Serbian in asterisks* shown in italics (and marked as Serbian). */
export function RichText({ text }: { text: string }): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : part.startsWith('*') && part.endsWith('*') && part.length > 2 ? (
      <em key={i} lang="sr-Latn">
        {part.slice(1, -1)}
      </em>
    ) : (
      part
    ),
  );
}

/** A grammar note: short text, tables, spoken examples, tips. */
export function GrammarCardView({ card }: { card: GrammarCard }) {
  return (
    <article className="grammar-card">
      <h2>{card.title}</h2>
      {card.blocks.map((b, i) => {
        switch (b.type) {
          case 'text':
            return (
              <p key={i}>
                <RichText text={b.text} />
              </p>
            );
          case 'tip':
            return (
              <p key={i} className="tip">
                <Icon name="bulb" size={20} />
                <span>
                  <RichText text={b.text} />
                </span>
              </p>
            );
          case 'table':
            return (
              <div key={i} className="table-card">
                <table className="conj">
                  {b.head.some(Boolean) && (
                    <thead>
                      <tr>
                        {b.head.map((h, j) => (
                          <th key={j}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c}>
                            <RichText text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'examples':
            return (
              <ul key={i} className="examples">
                {b.items.map((ex, j) => (
                  <li key={j}>
                    <SpeakButton text={ex.sr} small />
                    <span>
                      <strong lang="sr-Latn">{ex.sr}</strong>
                      <span className="muted">{ex.en}</span>
                    </span>
                  </li>
                ))}
              </ul>
            );
        }
      })}
    </article>
  );
}
