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
    let cards = 0;
    let inARow = 0;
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
          const unknown = new Set(keys(s.ex).filter((k) => isNew(k)).map((k) => course.glossary.get(k)!.vocab ?? k));
          if (unknown.size > NEW_IN_SENTENCE) bad.push(`${where}: ${[...unknown].join(', ')} without a card`);
          if (unknown.size && (s.ex.type === 'match' || s.ex.type === 'conversation')) bad.push(`${where}: ${[...unknown].join(', ')} not shown first`);
          fresh.forEach(learn);
          keys(s.ex).forEach(learn);
        }
        // Nothing of the lesson got lost on the way.
        const own = steps.filter((s) => !s.meet && !s.key.includes('/try'));
        if (own.map((s) => s.ex.id).join() !== plan.map((s) => s.ex.id).join()) bad.push(`${lesson.id}: exercises lost or cut in pieces`);
        const talk = steps.findIndex((s) => s.ex.type === 'conversation');
        // Before a conversation: its words, and between two cards something to do with them.
        for (let i = 1; i < talk; i++) {
          if (steps[i].meet && steps[i - 1].meet) inARow++;
          if (!steps[i].meet && (steps[i].ex.type !== 'tiles' || !steps[i].key.includes('/try'))) bad.push(`${lesson.id}: ${steps[i].ex.type} before the conversation`);
        }
        if (talk > 0) cards += steps.slice(0, talk).filter((s) => s.meet).length - 1;
        const targets = [...new Set(plan.flatMap((s) => s.targets))];
        if ([...new Set(steps.flatMap((s) => s.targets))].sort().join() !== [...targets].sort().join()) bad.push(`${lesson.id}: different words to remember`);
      }
    }
    expect(bad).toEqual([]);
    // Nearly always there is a line that can be put together with the words just met.
    expect(inARow / cards).toBeLessThan(0.15);
    expect(new Set(seen).size).toBe(seen.length);
  }, 60_000);
});
