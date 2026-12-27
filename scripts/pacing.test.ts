// New words over the whole course, for somebody who takes it in order: a few at a time, on a
// card before a sentence needs them, never too many in a lesson, and in yellow only once.
import { expect, describe, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { glossaryUpTo } from '../src/content/course.ts';
import { taughtTexts } from '../src/content/texts.ts';
import { keysIn } from '../src/engine/gloss.ts';
import { MAX_NEW, NEW_AT_ONCE, NEW_IN_SENTENCE, newWordTest } from '../src/engine/pacing.ts';
import { firstSightings } from '../src/engine/firstseen.ts';
import { emptyProgress } from '../src/progress/progress.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { newWordsByLesson } from './new-words.ts';

const course = loadCourseFromDisk();

describe('new words', () => {
  it('come a few at a time, on a card before they are needed', () => {
    const bad: string[] = [];
    const seen: string[] = [];
    const marker = firstSightings(course, emptyProgress('2026-12-22'), (k) => seen.push(k));
    {
      for (const { unit, lesson, plan, steps, fresh: all, progress } of newWordsByLesson(course)) {
        const glossary = glossaryUpTo(course, unit.id);
        const keys = (ex: Exercise) => [...new Set((ex.type === 'conversation' ? ex.lines.map((l) => l.text) : taughtTexts(ex)).flatMap((t) => keysIn(t, (k) => glossary.has(k))))];
        if (all.length > MAX_NEW) bad.push(`${lesson.id}: ${all.length} new words`);
        // In yellow: once in the lesson, and never something marked in an earlier one.
        const lit = steps.flatMap((s, i) => (s.fresh ?? []).filter((k) => marker.first(k, `${lesson.id} ${i}`, s.meet)));
        if (new Set(lit).size !== lit.length) bad.push(`${lesson.id}: in yellow twice`);
        if (new Set(steps.map((s) => s.key)).size !== steps.length) bad.push(`${lesson.id}: repeated keys`);
        const { isNew, learn } = newWordTest(course, progress);
        for (const s of steps) {
          const where = `${lesson.id} ${s.ex.type}`;
          const fresh = s.fresh ?? [];
          if (s.meet) {
            if (fresh.length > NEW_AT_ONCE || !fresh.length) bad.push(`${where}: ${fresh.length} words on a card`);
            fresh.filter((k) => !isNew(k) && !k.includes(' ')).forEach((k) => bad.push(`${where}: ${k} is not new`));
            fresh.forEach(learn);
            continue;
          }
          // Whatever is still unknown now was on no card: at most one, in something to understand.
          const unknown = new Set(keys(s.ex).filter(isNew).map((k) => course.glossary.get(k)!.vocab ?? k));
          if (unknown.size > NEW_IN_SENTENCE) bad.push(`${where}: ${[...unknown].join(', ')} without a card`);
          if (unknown.size && (s.ex.type === 'match' || s.ex.type === 'conversation')) bad.push(`${where}: ${[...unknown].join(', ')} not shown first`);
          if (s.ex.type === 'conversation' && fresh.length > NEW_AT_ONCE + 1) bad.push(`${where}: ${fresh.length} new words in one part`);
          fresh.forEach(learn);
          keys(s.ex).forEach(learn);
        }
        // Nothing of the lesson got lost on the way.
        const lines = (list: typeof steps) => list.flatMap((s) => (s.ex.type === 'conversation' ? s.ex.lines.map((l) => l.text) : []));
        if (lines(steps).join() !== lines(plan).join()) bad.push(`${lesson.id}: the conversation changed`);
        if (steps.filter((s) => !s.meet && s.ex.type !== 'conversation').length !== plan.filter((s) => s.ex.type !== 'conversation').length) bad.push(`${lesson.id}: exercises lost`);
        const targets = [...new Set(plan.flatMap((s) => s.targets))];
        if ([...new Set(steps.flatMap((s) => s.targets))].sort().join() !== [...targets].sort().join()) bad.push(`${lesson.id}: different words to remember`);
      }
    }
    expect(bad).toEqual([]);
    expect(new Set(seen).size).toBe(seen.length);
  }, 60_000);
});
