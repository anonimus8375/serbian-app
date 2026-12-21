// Plays every exercise of every unit with the right answer, the way a learner would,
// and checks the app accepts it. Also checks that tiles can actually build the answer,
// that every roleplay can reach its end, and that lessons have a sensible size.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { tileWords } from '../src/content/texts.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { checkpointSession, lessonSession, unitReviewSession } from '../src/engine/session.ts';
import { seeded } from '../src/engine/random.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();

/** The answer a learner gives, built the way the UI builds it. */
function rightAnswer(ex: Exercise): string | null {
  switch (ex.type) {
    case 'dialogue':
      return ex.buildWith ? tileWords(ex.options[ex.correct]).join(' ') : ex.options[ex.correct];
    case 'tiles':
      return tileWords(ex.accepted[0]).join(' ');
    case 'type':
      return ex.accepted[0];
    case 'listen':
      return ex.text;
    case 'fill':
      return ex.accepted[0];
    case 'aspect':
    case 'choice':
      return ex.options[ex.correct];
    default:
      return null;
  }
}

function canBuild(answer: string, bank: string[]): boolean {
  const left = [...bank];
  for (const w of tileWords(answer)) {
    const i = left.indexOf(w);
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

describe.each(course.units.map((u) => [u.id, u] as const))('unit %s', (_, unit) => {
  it('every exercise accepts its right answer', () => {
    const failures: string[] = [];
    const checkpoint = unit.checkpoint ? [{ id: `${unit.id}-checkpoint`, exercises: unit.checkpoint.exercises }] : [];
    for (const lesson of [...unit.lessons, ...checkpoint]) {
      for (const ex of lesson.exercises) {
        const where = `${lesson.id}/${ex.id}`;
        const answer = rightAnswer(ex);
        if (answer !== null && !evaluate(ex, answer).correct) failures.push(`${where}: "${answer}" rejected`);
        if (ex.type === 'tiles' && !canBuild(ex.accepted[0], [...tileWords(ex.accepted[0]), ...ex.distractors])) {
          failures.push(`${where}: tiles cannot build the answer`);
        }
        if (ex.type === 'listen' && ex.answer === 'pick' && new Set(ex.options).size !== ex.options?.length) {
          failures.push(`${where}: duplicate listening options`);
        }
        if ((ex.type === 'dialogue' || ex.type === 'choice') && new Set(ex.options).size !== ex.options.length) {
          failures.push(`${where}: duplicate options`);
        }
        if (ex.type === 'aspect') {
          // The explanation must name the form that is marked correct (catches a misplaced *).
          const right = ex.options[ex.correct].toLowerCase();
          if (!ex.why.toLowerCase().includes(right)) failures.push(`${where}: aspect answer "${right}" is not the one the explanation names`);
        }
        if (ex.type === 'match') {
          const left = ex.pairs.map((p) => p[0]);
          const right = ex.pairs.map((p) => p[1]);
          if (new Set(left).size !== left.length || new Set(right).size !== right.length) failures.push(`${where}: duplicate match items`);
        }
        if (ex.type === 'roleplay') {
          const seen = new Set<string>();
          const ends: string[] = [];
          const walk = (id: string) => {
            if (seen.has(id)) return;
            seen.add(id);
            for (const r of ex.nodes[id].replies) if (!r.wrong) (r.next ? walk(r.next) : ends.push(id));
          };
          walk(ex.start);
          if (!ends.length) failures.push(`${where}: roleplay never ends`);
          const unreached = Object.keys(ex.nodes).filter((n) => !seen.has(n));
          if (unreached.length) failures.push(`${where}: roleplay nodes never reached: ${unreached.join(', ')}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('has a full set of lessons of a good size', () => {
    expect(unit.lessons.length).toBeGreaterThanOrEqual(6);
    expect(unit.lessons[0].kind).toBe('conversation');
    expect(unit.lessons.at(-1)!.kind).toBe('your-turn');
    for (const l of unit.lessons) expect(l.exercises.length, l.id).toBeGreaterThanOrEqual(6);
    // A lesson takes 3 to 5 minutes: never more than 15 exercises.
    for (const l of unit.lessons) expect(l.exercises.length, l.id).toBeLessThanOrEqual(15);
  });

  it('a section checkpoint opens with its story', () => {
    if (!unit.checkpoint) return;
    const s = checkpointSession(course, unit, seeded(2));
    expect(s.steps[0].ex.type).toBe('conversation');
    expect(s.steps.length).toBeGreaterThan(unit.checkpoint.exercises.length);
  });

  it('builds lessons and a unit review', () => {
    for (const l of unit.lessons) expect(lessonSession(course, unit, l).steps.length).toBe(l.exercises.length);
    expect(unitReviewSession(course, unit, seeded(1)).steps.length).toBeGreaterThan(8);
  });
});
