// The learning path: every lesson of every unit, then the unit review (trophy).
// Units and lessons unlock in order; a unit can also be tested out.
import type { Course } from '../content/course.ts';
import type { Lesson, Unit } from '../content/schema.ts';
import type { Progress } from '../progress/progress.ts';
import { goldRounds, quickRound, requiredRounds, roundsDone } from './rounds.ts';

export type NodeState = 'done' | 'current' | 'locked';

/** Rounds of a lesson: done so far, needed to move on, and needed for gold. */
export interface Rounds {
  done: number;
  required: number;
  gold: number;
  /** The next round is a short one. */
  quick: boolean;
}

export type PathNode =
  | { kind: 'lesson'; unit: Unit; lesson: Lesson; index: number; state: NodeState; rounds: Rounds }
  | { kind: 'review'; unit: Unit; state: NodeState }
  | { kind: 'checkpoint'; unit: Unit; state: NodeState };

export function pathNodes(course: Course, progress: Progress): PathNode[] {
  const nodes: PathNode[] = [];
  let currentFound = false;
  const state = (done: boolean): NodeState => {
    if (done) return 'done';
    if (currentFound) return 'locked';
    currentFound = true;
    return 'current';
  };
  course.units.forEach((unit, i) => {
    const unitDone = !!progress.units[unit.id];
    unit.lessons.forEach((lesson, index) => {
      const rounds = { done: roundsDone(progress, unit, lesson), required: requiredRounds(lesson), gold: goldRounds(lesson), quick: quickRound(progress, lesson) };
      nodes.push({ kind: 'lesson', unit, lesson, index, state: state(unitDone || rounds.done >= rounds.required), rounds });
    });
    nodes.push({ kind: 'review', unit, state: state(unitDone) });
    if (unit.checkpoint) {
      // Passed, or skipped by testing out of a later unit.
      const later = course.units.slice(i + 1).some((u) => progress.units[u.id]);
      nodes.push({ kind: 'checkpoint', unit, state: state(!!progress.checkpoints[unit.id] || later) });
    }
  });
  return nodes;
}

/** The unit the learner is working on (the first not yet completed). */
export function currentUnit(course: Course, progress: Progress): Unit | undefined {
  return course.units.find((u) => !progress.units[u.id]) ?? course.units.at(-1);
}

/** Units the learner has reached: done ones plus the current one. */
export function reachedUnits(course: Course, progress: Progress): Unit[] {
  const current = currentUnit(course, progress);
  return course.units.filter((u) => progress.units[u.id] || u === current);
}
