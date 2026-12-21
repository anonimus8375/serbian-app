// The learning path: every lesson of every unit, then the unit review (trophy).
// Units and lessons unlock in order; a unit can also be tested out.
import type { Course } from '../content/course.ts';
import type { Lesson, Unit } from '../content/schema.ts';
import type { Progress } from '../progress/progress.ts';

export type NodeState = 'done' | 'current' | 'locked';

export type PathNode =
  | { kind: 'lesson'; unit: Unit; lesson: Lesson; index: number; state: NodeState }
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
      nodes.push({ kind: 'lesson', unit, lesson, index, state: state(unitDone || !!progress.lessons[lesson.id]) });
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
