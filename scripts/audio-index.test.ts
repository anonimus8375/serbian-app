import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clipKey } from '../src/audio/clipKey.ts';
import { allSpokenTexts } from '../src/audio/texts.ts';
import { loadContent } from './content-files.ts';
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
    const files = new Set(Object.values(VOICE_DIR).flatMap((v) => readdirSync(join(dir, v)).map((f) => `${v}/${f}`)));
    const absent = Object.values(index.items)
      .flatMap(([h, voices]) => [...voices].map((v) => `${VOICE_DIR[v]}/${h}.mp3`))
      .filter((f) => !files.has(f));
    expect(absent).toEqual([]);
  });

  // Walks the raw files instead of asking allSpokenTexts, which once forgot the stories.
  it('has a clip for every spoken line in the unit files, stories included', () => {
    const lines: string[] = [];
    const walk = (node: unknown, key = ''): void => {
      if (Array.isArray(node)) node.forEach((n) => walk(n, key));
      else if (node && typeof node === 'object') {
        const o = node as Record<string, unknown>;
        if (typeof o.speaker === 'string') lines.push(String(o.text ?? o.line));
        if (o.type === 'listen') lines.push(String(o.text));
        if (key === 'replies') lines.push(String(o.text));
        Object.entries(o).forEach(([k, v]) => walk(v, k));
      }
    };
    loadContent().units.forEach((u) => walk(u.data));
    expect(lines.length).toBeGreaterThan(10000);
    expect([...new Set(lines)].filter((t) => !index.items[clipKey(t)])).toEqual([]);
  });
});
