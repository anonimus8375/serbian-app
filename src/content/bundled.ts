// The course bundled into the app by Vite (scripts build it from disk instead).
import charactersJson from '../../content/characters.json';
import lexicon from '../../content/lexicon.json';
import cyrillicJson from '../../content/cyrillic.json';
import { buildCourse, type Course } from './course.ts';
import { CyrillicModule } from './cyrillic.ts';
import { Characters, Unit } from './schema.ts';

let cached: Course | undefined;

export function loadCourse(): Course {
  if (cached) return cached;
  const files = import.meta.glob('../../content/units/*.json', { eager: true, import: 'default' });
  const units = Object.values(files).map((data) => Unit.parse(data));
  cached = buildCourse(units, Characters.parse(charactersJson), lexicon);
  return cached;
}

let cachedCyrillic: CyrillicModule | undefined;

export const loadCyrillic = (): CyrillicModule => (cachedCyrillic ??= CyrillicModule.parse(cyrillicJson));
