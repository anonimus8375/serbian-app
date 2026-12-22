import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Unit } from '../content/schema.ts';
import type { PathNode } from '../engine/path.ts';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { StatsBar } from './StatsBar.tsx';

// Horizontal offsets (px) that make the path wind left and right.
const WAVE = [0, 46, 70, 46, 0, -46, -70, -46];
const COLORS = ['blue', 'purple', 'green', 'orange', 'teal', 'red'];

interface Props {
  nodes: PathNode[];
  level: string;
  streak: number;
  xp: number;
  practisedToday: boolean;
  onStart: (node: PathNode) => void;
  onTestOut: (unit: Unit) => void;
  onGuide: (unit: Unit) => void;
  /** The card of the optional Cyrillic module, shown where it unlocks (before B2). */
  extra?: ReactNode;
}

export function LearnScreen({ nodes, level, streak, xp, practisedToday, onStart, onTestOut, onGuide, extra }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  // Group the flat path into units, keeping each node's index along the path.
  const units: { unit: Unit; nodes: { node: PathNode; i: number }[] }[] = [];
  nodes.forEach((node, i) => {
    const last = units[units.length - 1];
    if (last?.unit === node.unit) last.nodes.push({ node, i });
    else units.push({ unit: node.unit, nodes: [{ node, i }] });
  });

  return (
    <div className="screen learn" onClick={() => setOpen(null)}>
      <StatsBar level={level} streak={streak} xp={xp} practisedToday={practisedToday} />

      {units.map(({ unit, nodes: unitNodes }, u) => {
        const unitLocked = unitNodes.every(({ node }) => node.state === 'locked');
        const number = Number(unit.id.slice(3));
        return (
          <Fragment key={unit.id}>
          {unit.id === 'b2-01' && extra}
          <section className={`unit c-${COLORS[u % COLORS.length]}`}>
            <header className="unit-banner">
              <div>
                <p className="unit-kicker">
                  {unit.level.toUpperCase()} · Section {unit.section} · Unit {number}
                </p>
                <h2 lang="sr-Latn">{unit.title}</h2>
                <p className="unit-sub">{unit.titleEn}</p>
              </div>
              {unitLocked ? (
                <button
                  className="unit-jump"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTestOut(unit);
                  }}
                >
                  Jump here?
                </button>
              ) : (
                <button
                  className="unit-guide"
                  aria-label="Unit guide: grammar and key phrases"
                  onClick={(e) => {
                    e.stopPropagation();
                    onGuide(unit);
                  }}
                >
                  <Icon name="book" size={22} />
                </button>
              )}
            </header>

            <div className="path">
              {unitNodes.map(({ node, i }) => {
                const { state } = node;
                const isTrophy = node.kind === 'review';
                const isCheckpoint = node.kind === 'checkpoint';
                const x = WAVE[(i + u * 2) % WAVE.length];
                const lessons = unit.lessons.length;
                return (
                  <div
                    key={i}
                    className={`node-row${state === 'current' ? ' has-start' : ''}`}
                    style={{ '--x': `${x}px` } as CSSProperties}
                    ref={state === 'current' ? currentRef : undefined}
                  >
                    {state === 'current' && open !== i && <div className="node-start">Start</div>}
                    <button
                      className={`node ${state}${isTrophy ? ' trophy' : ''}${isCheckpoint ? ' checkpoint' : ''}`}
                      aria-label={`${unit.title}, ${isCheckpoint ? 'section checkpoint' : isTrophy ? 'unit review' : `lesson ${node.index + 1}`}, ${state}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpen(open === i ? null : i);
                      }}
                    >
                      <Icon
                        name={state === 'locked' ? 'lock' : isCheckpoint ? 'flag' : isTrophy ? 'trophy' : state === 'done' ? 'check' : 'star'}
                        size={state === 'locked' ? 28 : 34}
                      />
                    </button>
                    {open === i && (
                      <div className={`node-pop ${state}`} onClick={(e) => e.stopPropagation()}>
                        <h3>
                          {node.kind === 'lesson'
                            ? node.lesson.title
                            : node.kind === 'checkpoint'
                              ? `Checkpoint: ${unit.checkpoint?.title ?? ''}`
                              : 'Unit review'}
                        </h3>
                        <p>
                          {state === 'locked'
                            ? 'Complete the lessons above to unlock this one.'
                            : node.kind === 'checkpoint'
                              ? `A story, then a test on all of section ${unit.section}. Get 80% to move on.`
                              : node.kind === 'review'
                              ? 'The whole unit, mixed. Get 80% right to complete it.'
                              : `Lesson ${node.index + 1} of ${lessons}`}
                        </p>
                        {state !== 'locked' && (
                          <Button
                            block
                            variant={state === 'done' ? 'outline' : 'primary'}
                            onClick={() => {
                              setOpen(null);
                              onStart(node);
                            }}
                          >
                            {state === 'done' ? 'Practise again +5 XP' : isCheckpoint ? 'Start +20 XP' : isTrophy ? 'Start +15 XP' : 'Start +10 XP'}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
          </Fragment>
        );
      })}

      <div className="card coming-soon">
        <Icon name="trophy" size={28} />
        <p>
          <strong>The end of the path, for now.</strong>
          <br />
          <span className="muted">After B2, keep going with your reviews, the stories and real people.</span>
        </p>
      </div>
    </div>
  );
}
