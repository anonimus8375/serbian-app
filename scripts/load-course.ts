// Builds the course from the JSON files on disk, for scripts and tests (the app
// bundles them through Vite instead).
import { buildCourse, type Course } from '../src/content/course.ts';
import { Answers } from '../src/content/answers.ts';
import { Characters, Unit } from '../src/content/schema.ts';
import { CyrillicModule } from '../src/content/cyrillic.ts';
import { PassageFile } from '../src/content/passages.ts';
import { PracticeFile } from '../src/content/practice.ts';
import { readFileSync } from 'node:fs';
import { loadContent, loadCyrillic } from './content-files.ts';

export function loadCourseFromDisk(): Course {
  const { units, characters } = loadContent();
  return buildCourse(
    units.map((f) => Unit.parse(f.data)),
    Characters.parse(characters.data),
    JSON.parse(readFileSync(new URL('../content/lexicon.json', import.meta.url), 'utf8')),
    Answers.parse(JSON.parse(readFileSync(new URL('../content/answers.json', import.meta.url), 'utf8'))),
    JSON.parse(readFileSync(new URL('../content/spiral.json', import.meta.url), 'utf8')),
    JSON.parse(readFileSync(new URL('../content/forms.json', import.meta.url), 'utf8')),
    PracticeFile.parse(JSON.parse(readFileSync(new URL('../content/practice.json', import.meta.url), 'utf8'))),
    PassageFile.parse(JSON.parse(readFileSync(new URL('../content/passages.json', import.meta.url), 'utf8'))),
    JSON.parse(readFileSync(new URL('../content/returns.json', import.meta.url), 'utf8')),
  );
}

export const loadCyrillicFromDisk = (): CyrillicModule => CyrillicModule.parse(loadCyrillic().data);
