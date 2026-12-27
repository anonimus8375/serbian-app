import { expect, it } from 'vitest';
import type { Course } from '../src/content/course.ts';
import { echoes } from './echoes.ts';
import { loadCourseFromDisk } from './load-course.ts';

const talk = (...lines: string[]) =>
  ({ units: [{ id: 'a1-99', lessons: [{ id: 'a1-99-l1', exercises: [{ id: 'e1', type: 'conversation', lines: lines.map((text) => ({ text })) }] }] }] }) as unknown as Course;

it('nobody only repeats what they were told', () => {
  expect(echoes(talk('Dobar dan!', 'Dobar dan.'))).toHaveLength(1);
  expect(echoes(talk('Dobar dan!', 'Dobar dan. Kako ste?'))).toEqual([]);
  expect(echoes(loadCourseFromDisk())).toEqual([]);
});
