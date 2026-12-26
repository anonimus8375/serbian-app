// Checkpoint conversations: a wrong reply must be worth reading, not a word that gives itself away.
import { expect, it } from 'vitest';
import { loadCourseFromDisk } from './load-course.ts';

it('no checkpoint reply is a single word', () => {
  const bare = loadCourseFromDisk().units.flatMap((u) =>
    (u.checkpoint?.exercises ?? []).flatMap((ex) =>
      ex.type === 'dialogue' ? ex.options.filter((o, i) => i !== ex.correct && !o.trim().includes(' ')).map((o) => `${u.id} ${ex.line}: ${o}`) : [],
    ),
  );
  expect(bare).toEqual([]);
});
