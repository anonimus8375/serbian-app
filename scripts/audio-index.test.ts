import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clipKey } from '../src/audio/clipKey.ts';
import { allSpokenTexts } from '../src/audio/texts.ts';
import { loadCourseFromDisk, loadCyrillicFromDisk } from './load-course.ts';

const dir = join(import.meta.dirname, '..', 'public', 'audio');
const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf-8')) as {
  voices: string[];
  items: Record<string, [string, string]>;
};
const VOICE_DIR: Record<string, string> = { n: 'nicholas', s: 'sophie' };

describe('recorded audio', () => {
  it('has a clip for every phrase the app speaks (run `npm run audio` if not)', () => {
    const missing = allSpokenTexts(loadCourseFromDisk(), loadCyrillicFromDisk())
      .filter(({ text, voice }) => !index.items[clipKey(text)]?.[1].includes(voice[0]))
      .map(({ text, voice }) => `${voice}: ${text}`);
    expect(missing).toEqual([]);
  });

  it('has every clip file the index lists, in every voice', () => {
    const absent = Object.values(index.items)
      .flatMap(([h, voices]) => [...voices].map((v) => `${VOICE_DIR[v]}/${h}.mp3`))
      .filter((f) => !existsSync(join(dir, f)));
    expect(absent).toEqual([]);
  });
});
