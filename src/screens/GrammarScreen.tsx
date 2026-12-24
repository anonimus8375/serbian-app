import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GrammarCard, Unit } from '../content/schema.ts';
import { GrammarCardView } from '../ui/GrammarCardView.tsx';
import { Icon } from '../ui/Icon.tsx';
import { useCourse } from '../ui/CourseContext.tsx';

/** Every grammar card; those of units not reached yet are locked. */
export function GrammarScreen({ reached, extra }: { reached: Set<string>; extra?: ReactNode }) {
  const course = useCourse();
  const [open, setOpen] = useState<GrammarCard | null>(null);
  const listAt = useRef(0);

  // A note opens at its top; going back returns to the same place in the list.
  useLayoutEffect(() => {
    window.scrollTo(0, open ? 0 : listAt.current);
  }, [open]);

  if (open) {
    return (
      <div className="screen">
        <button className="back-link" onClick={() => setOpen(null)}>
          ‹ Grammar
        </button>
        <GrammarCardView card={open} />
      </div>
    );
  }

  const byUnit = new Map<Unit, GrammarCard[]>();
  for (const { card, unit } of course.grammar.values()) byUnit.set(unit, [...(byUnit.get(unit) ?? []), card]);

  return (
    <div className="screen">
      <h1 className="screen-title">Grammar</h1>
      <p className="muted">Short notes with tables and examples. New ones unlock as you reach their unit.</p>
      {extra}
      {[...byUnit].map(([unit, cards]) => {
        const locked = !reached.has(unit.id);
        return (
          <section key={unit.id}>
            <h3 className="section-label">
              {unit.level.toUpperCase()} · Unit {Number(unit.id.slice(3))} · <span lang="sr-Latn">{unit.title}</span>
            </h3>
            {cards.map((card) => (
              <button
                key={card.id}
                className="card card-pressable row-card"
                disabled={locked}
                onClick={() => {
                  listAt.current = window.scrollY;
                  setOpen(card);
                }}
              >
                <span className="row-icon c-purple">
                  <Icon name={locked ? 'lock' : 'book'} size={26} />
                </span>
                <span className="row-text">
                  <h3>{card.title}</h3>
                  <span className="muted">{card.summary}</span>
                </span>
                <Icon name="chevron" size={20} className="faint" />
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}
