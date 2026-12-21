import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { toast } from '../ui/toast.tsx';
import type { DemoUnit } from '../demo/sample.ts';
import { StatsBar } from './StatsBar.tsx';

// Horizontal offsets (px) that make the path wind left and right.
const WAVE = [0, 46, 70, 46, 0, -46, -70, -46];

interface Props {
  units: DemoUnit[];
  /** Number of lessons completed, counted along the whole path. */
  done: number;
  streak: number;
  xp: number;
  onStart: (lessonIndex: number) => void;
}

type NodeState = 'done' | 'current' | 'locked';

export function LearnScreen({ units, done, streak, xp, onStart }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  let index = 0;
  return (
    <div className="screen learn" onClick={() => setOpen(null)}>
      <StatsBar streak={streak} xp={xp} />
      <p className="preview-note">Design preview · sample lessons</p>

      {units.map((unit, u) => {
        const firstIndex = index;
        const unitLocked = firstIndex > done;
        return (
          <section key={unit.title} className={`unit c-${unit.color}`}>
            <header className="unit-banner">
              <div>
                <p className="unit-kicker">A1 · Unit {u + 1}</p>
                <h2>{unit.title}</h2>
                <p className="unit-sub">{unit.subtitle}</p>
              </div>
              {unitLocked ? (
                <button
                  className="unit-jump"
                  onClick={(e) => {
                    e.stopPropagation();
                    toast('Testing out of a unit arrives in phase 3.');
                  }}
                >
                  Jump here?
                </button>
              ) : (
                <button
                  className="unit-guide"
                  aria-label="Unit grammar notes"
                  onClick={(e) => {
                    e.stopPropagation();
                    toast('Unit guidebooks arrive in phase 3.');
                  }}
                >
                  <Icon name="book" size={22} />
                </button>
              )}
            </header>

            <div className="path">
              {Array.from({ length: unit.lessons }, (_, l) => {
                const i = index++;
                const state: NodeState = i < done ? 'done' : i === done ? 'current' : 'locked';
                const isTrophy = l === unit.lessons - 1;
                const x = WAVE[(i + u * 2) % WAVE.length];
                return (
                  <div
                    key={i}
                    className={`node-row${state === 'current' ? ' has-start' : ''}`}
                    style={{ '--x': `${x}px` } as CSSProperties}
                    ref={state === 'current' ? currentRef : undefined}
                  >
                    {state === 'current' && open !== i && <div className="node-start">Start</div>}
                    <button
                      className={`node ${state}${isTrophy ? ' trophy' : ''}`}
                      aria-label={`${unit.title}, ${isTrophy ? 'unit review' : `lesson ${l + 1}`}, ${state}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpen(open === i ? null : i);
                      }}
                    >
                      <Icon
                        name={state === 'locked' ? 'lock' : isTrophy ? 'trophy' : state === 'done' ? 'check' : 'star'}
                        size={state === 'locked' ? 28 : 34}
                      />
                    </button>
                    {open === i && (
                      <div className={`node-pop ${state}`} onClick={(e) => e.stopPropagation()}>
                        <h3>{isTrophy ? 'Unit review' : unit.title}</h3>
                        <p>
                          {state === 'locked'
                            ? 'Complete all the levels above to unlock this one.'
                            : isTrophy
                              ? 'Put the whole unit together in a conversation.'
                              : `Lesson ${l + 1} of ${unit.lessons - 1}`}
                        </p>
                        {state !== 'locked' && (
                          <Button
                            block
                            variant={state === 'done' ? 'outline' : 'primary'}
                            onClick={() => {
                              setOpen(null);
                              onStart(i);
                            }}
                          >
                            {state === 'done' ? 'Practice again +5 XP' : 'Start +10 XP'}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
