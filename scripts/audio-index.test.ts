import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clipKey } from '../src/audio/clipKey.ts';
import { allSpokenTexts } from '../src/audio/texts.ts';
import { loadCourseFromDisk } from './load-course.ts';

const dir = join(import.meta.dirname, '..', 'public', 'audio');
const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf-8')) as {
  voices: string[];
  items: Record<string, string>;
};

describe('recorded audio', () => {
  it('has a clip for every phrase the app speaks (run `npm run audio` if not)', () => {
    const missing = allSpokenTexts(loadCourseFromDisk()).map(clipKey).filter((k) => !(k in index.items));
    expect(missing).toEqual([]);
  });

  it('has every clip file the index lists, in every voice', () => {
    const absent = index.voices.flatMap((v) =>
      Object.values(index.items)
        .map((h) => `${v}/${h}.mp3`)
        .filter((f) => !existsSync(join(dir, f))),
    );
    expect(absent).toEqual([]);
  });
});
