import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Unit } from '../content/schema.ts';
import type { PathNode, Rounds } from '../engine/path.ts';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { cardSide, pathRows } from '../ui/pathLayout.ts';
import { StatsBar } from './StatsBar.tsx';

// Horizontal offsets (px) that make the path wind left and right.
const WAVE = [0, 46, 70, 46, 0, -46, -70, -46];
const COLORS = ['blue', 'purple', 'green', 'orange', 'teal', 'pink'];

/**
 * The circles of one unit, drawn only while they are near the screen (the current unit always): the whole course is
 * more than 2,000 circles. The box always has its full height, so nothing moves.
 */
function UnitPath({ height, current, children }: { height: number; current: boolean; children: () => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver((seen) => setNear(seen[seen.length - 1].isIntersecting), { rootMargin: '1600px 0px' });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="path" style={{ height }} ref={box}>
      {(near || current) && children()}
    </div>
  );
}

/**
 * The card of a tapped circle. It always stays on its own unit's path: the banner of the next unit is drawn over the
 * path, so a card that reached it would lose its button behind it.
 */
function NodeCard({ circles, index, children }: { circles: PathNode[]; index: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<'below' | 'above'>('below');
  // Before the first paint, and again if its text wraps differently (another width).
  useLayoutEffect(() => {
    const card = box.current!;
    const place = () => {
      setSide(cardSide(circles, index, card.offsetHeight));
      card.style.setProperty('--banner-h', `${card.closest('.unit')!.querySelector<HTMLElement>('.unit-banner')!.offsetHeight}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(card);
    return () => observer.disconnect();
  }, [circles, index]);
  return (
    <div
      ref={box}
      className={`node-pop ${circles[index].state} ${side}`}
      onClick={(e) => e.stopPropagation()}
      // At its full size now: if part of it is behind the unit's banner or the tab bar, bring it into view.
      onAnimationEnd={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
    >
      {children}
    </div>
  );
}

interface Props {
  nodes: PathNode[];
  level: string;
  streak: number;
  xp: number;
  practisedToday: boolean;
  onStart: (node: PathNode) => void;
  onTestOut: (unit: Unit) => void;
  /** The furthest unit a test can jump to (its id). */
  jumpTo: string;
  onGuide: (unit: Unit) => void;
  /** The card of the optional Cyrillic module, shown where it unlocks (before B2). */
  extra?: ReactNode;
  /** What stands under a unit's circles: its longer text. */
  after?: (unit: Unit) => ReactNode;
}

/** The ring around the current lesson: one piece per round, filled as they are done. */
function RoundRing({ rounds }: { rounds: Rounds }) {
  const r = 47;
  const all = 2 * Math.PI * r;
  const gap = rounds.required > 1 ? 14 : 0;
  const piece = all / rounds.required - gap;
  return (
    <svg className="round-ring" viewBox="0 0 104 104" aria-hidden="true">
      {Array.from({ length: rounds.required }, (_, i) => (
        <circle
          key={i}
          className={i < rounds.done ? 'on' : undefined}
          cx="52"
          cy="52"
          r={r}
          strokeDasharray={`${piece} ${all - piece}`}
          strokeDashoffset={-(i * (piece + gap) + gap / 2)}
          transform="rotate(-90 52 52)"
        />
      ))}
    </svg>
  );
}

/** What the next round of a lesson is about. */
function roundText({ done, required, gold, quick }: Rounds): string {
  if (done >= gold) return 'Gold! Practise it again whenever you like.';
  if (done >= required) return 'Done. One more round, all from memory, turns it gold.';
  if (required === 1) return '';
  if (quick) return `Round ${done + 1} of ${required}: a short one, all from memory.`;
  return done === 0 ? `Round 1 of ${required}: learn the new words.` : `Round ${done + 1} of ${required}: the same words, now from memory.`;
}

export function LearnScreen({ nodes, level, streak, xp, practisedToday, onStart, onTestOut, jumpTo, onGuide, extra, after }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (currentRef.current) currentRef.current.scrollIntoView({ block: 'center' });
    else window.scrollTo(0, document.body.scrollHeight); // the whole course is done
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
        const circles = unitNodes.map(({ node }) => node);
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
                {unitLocked && unit.id > jumpTo ? null : unitLocked ? (
                  <button
                    className="unit-jump"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(null);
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
                      setOpen(null);
                      onGuide(unit);
                    }}
                  >
                    <Icon name="book" size={26} />
                  </button>
                )}
              </header>

              <UnitPath height={pathRows(circles).height} current={unitNodes.some(({ node }) => node.state === 'current')}>
                {() => unitNodes.map(({ node, i }, at) => {
                  const { state } = node;
                  const isTrophy = node.kind === 'review';
                  const isCheckpoint = node.kind === 'checkpoint';
                  const x = WAVE[(i + u * 2) % WAVE.length];
                  const lessons = unit.lessons.length;
                  const rounds = node.kind === 'lesson' ? node.rounds : undefined;
                  const isGold = !!rounds && rounds.done >= rounds.gold;
                  return (
                    <div
                      key={i}
                      className={`node-row${state === 'current' ? ' has-start' : ''}`}
                      style={{ '--x': `${x}px` } as CSSProperties}
                      ref={state === 'current' ? currentRef : undefined}
                    >
                      {state === 'current' && open !== i && <div className="node-start">Start</div>}
                      {rounds && state === 'current' && <RoundRing rounds={rounds} />}
                      <button
                        className={`node ${state}${isTrophy || isGold ? ' trophy' : ''}${isCheckpoint ? ' checkpoint' : ''}`}
                        aria-label={`${unit.title}, ${isCheckpoint ? 'section checkpoint' : isTrophy ? 'unit review' : `lesson ${node.index + 1}`}, ${isGold ? 'gold' : state}${rounds && state === 'current' ? `, round ${rounds.done + 1} of ${rounds.required}` : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen(open === i ? null : i);
                        }}
                      >
                        <Icon
                          name={state === 'locked' ? 'lock' : isCheckpoint ? 'flag' : isTrophy ? 'trophy' : state === 'done' && !isGold ? 'check' : 'star'}
                          size={state === 'locked' ? 26 : 34}
                        />
                      </button>
                      {open === i && (
                        <NodeCard circles={circles} index={at}>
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
                                  : `Lesson ${node.index + 1} of ${lessons}. ${rounds ? roundText(rounds) : ''}`}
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
                              {state !== 'done' ? 'Start' : rounds && !isGold ? 'Go for gold' : 'Practise again'} +{isCheckpoint ? 20 : isTrophy ? 15 : isGold ? 5 : 10} XP
                            </Button>
                          )}
                        </NodeCard>
                      )}
                    </div>
                  );
                })}
              </UnitPath>
              {after?.(unit)}
            </section>
          </Fragment>
        );
      })}

      <div className="card coming-soon">
        <Icon name="trophy" size={26} />
        <p>
          <strong>The end of the path, for now.</strong>
          <br />
          <span className="muted">After B2, keep going with your reviews, the stories and real people.</span>
        </p>
      </div>
    </div>
  );
}
