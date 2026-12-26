// The course bundled into the app by Vite (scripts build it from disk instead). Not validated again here: the build
// already fails on malformed content, and checking 198 units on every start keeps a phone busy.
import charactersJson from '../../content/characters.json';
import answersJson from '../../content/answers.json';
import forms from '../../content/forms.json';
import lexicon from '../../content/lexicon.json';
import spiral from '../../content/spiral.json';
import returns from '../../content/returns.json';
import practice from '../../content/practice.json';
import passages from '../../content/passages.json';
import cyrillicJson from '../../content/cyrillic.json';
import type { Answers } from './answers.ts';
import { buildCourse, type Course } from './course.ts';
import type { CyrillicModule } from './cyrillic.ts';
import type { PassageFile } from './passages.ts';
import type { PracticeFile } from './practice.ts';
import type { Character, Unit } from './schema.ts';

let cached: Course | undefined;

export function loadCourse(): Course {
  if (cached) return cached;
  const files = import.meta.glob('../../content/units/*.json', { eager: true, import: 'default' });
  const units = Object.values(files) as Unit[];
  cached = buildCourse(units, charactersJson as Character[], lexicon, answersJson as unknown as Answers, spiral, forms, practice as PracticeFile, passages as unknown as PassageFile, returns);
  return cached;
}

let cachedCyrillic: CyrillicModule | undefined;

export const loadCyrillic = (): CyrillicModule => (cachedCyrillic ??= cyrillicJson as CyrillicModule);
