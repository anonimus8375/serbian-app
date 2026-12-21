// The course bundled into the app by Vite (scripts build it from disk instead).
import charactersJson from '../../content/characters.json';
import { buildCourse, type Course } from './course.ts';
import { Characters, Unit } from './schema.ts';

let cached: Course | undefined;

export function loadCourse(): Course {
  if (cached) return cached;
  const files = import.meta.glob('../../content/units/*.json', { eager: true, import: 'default' });
  const units = Object.values(files).map((data) => Unit.parse(data));
  cached = buildCourse(units, Characters.parse(charactersJson));
  return cached;
}
