import { useState } from 'react';
import { written } from '../content/names.ts';
import type { GrammarCard, Unit } from '../content/schema.ts';
import { say } from '../exercises/SpeakButton.tsx';
import { Button } from '../ui/Button.tsx';
import { GrammarCardView } from '../ui/GrammarCardView.tsx';
import { Icon } from '../ui/Icon.tsx';

/** A unit's guidebook: its situation, grammar cards and key phrases. */
export function UnitGuide({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const [card, setCard] = useState<GrammarCard | null>(null);
  const phrases = Object.entries(unit.glossary).filter(([k]) => k.includes(' '));
  const words = Object.entries(unit.glossary).filter(([k]) => !k.includes(' '));

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet guide-sheet" onClick={(e) => e.stopPropagation()}>
        {card ? (
          <>
            <button className="back-link" onClick={() => setCard(null)}>
              ‹ Guide
            </button>
            <GrammarCardView card={card} />
          </>
        ) : (
          <>
            <p className="sheet-kicker">
              <Icon name="book" size={18} /> Unit guide
            </p>
            <h2 lang="sr-Latn">{unit.title}</h2>
            <p className="muted">{unit.situation}</p>

            {unit.grammar.length > 0 && <h3 className="section-label">Grammar</h3>}
            {unit.grammar.map((c) => (
              <button key={c.id} className="card card-pressable row-card" onClick={() => setCard(c)}>
                <span className="row-text">
                  <h3>{c.title}</h3>
                  <span className="muted">{c.summary}</span>
                </span>
                <Icon name="chevron" size={20} className="faint" />
              </button>
            ))}

            {[
              ['Key phrases', phrases],
              ['Words', words],
            ].map(([label, list]) =>
              (list as [string, { en: string }][]).length ? (
                <section key={label as string}>
                  <h3 className="section-label">{label as string}</h3>
                  <ul className="phrase-list">
                    {(list as [string, { en: string }][]).map(([k, g]) => (
                      <li key={k}>
                        <button onClick={() => say(k)}>
                          <Icon name="speaker" size={18} />
                          <strong lang="sr-Latn">{written(k)}</strong>
                          <span className="muted">{g.en}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )}
          </>
        )}
        <Button block onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
