// Builds the course from the JSON files on disk, for scripts and tests (the app
// bundles them through Vite instead).
import { buildCourse, type Course } from '../src/content/course.ts';
import { Characters, Unit } from '../src/content/schema.ts';
import { CyrillicModule } from '../src/content/cyrillic.ts';
import { loadContent, loadCyrillic } from './content-files.ts';

export function loadCourseFromDisk(): Course {
  const { units, characters } = loadContent();
  return buildCourse(
    units.map((f) => Unit.parse(f.data)),
    Characters.parse(characters.data),
  );
}

export const loadCyrillicFromDisk = (): CyrillicModule => CyrillicModule.parse(loadCyrillic().data);
