// Records every Serbian phrase the app speaks with natural neural voices, so the app
// plays a human-sounding clip instead of the device's robotic text-to-speech.
//
//   npm run audio            record what is missing
//   npm run audio -- --prune also delete clips no longer used
//
// Needs Python with edge-tts (one-time setup, see README):
//   python -m venv .venv && .venv/Scripts/python -m pip install edge-tts
// Output: public/audio/<voice>/<hash>.mp3 and public/audio/index.json, committed to git.
// Recordings by the native speaker can later replace any clip (same file name).

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clipKey } from '../src/audio/clipKey.ts';
import { allSpokenTexts } from '../src/audio/texts.ts';
import { loadCourseFromDisk, loadCyrillicFromDisk } from './load-course.ts';
import { toCyrillic } from '../src/engine/cyrillic.ts';

const VOICES = {
  sophie: 'sr-RS-SophieNeural',
  nicholas: 'sr-RS-NicholasNeural',
} as const;

const OUT = join(import.meta.dirname, '..', 'public', 'audio');
const PYTHON =
  process.env.EDGE_TTS_PYTHON ??
  join(import.meta.dirname, '..', '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

const hashOf = (key: string) => createHash('sha1').update(key).digest('hex').slice(0, 16);

interface Job {
  voice: string;
  text: string;
  file: string;
}

/** Records the clips in one Python process (scripts/record-clips.py), several at a time. */
function record(jobs: Job[]): Promise<void> {
  if (jobs.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const child = spawn(PYTHON, [join(import.meta.dirname, 'record-clips.py')], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Recording stopped: run it again to carry on.'))));
    child.stdin.end(JSON.stringify(jobs));
  });
}

async function main() {
  if (!existsSync(PYTHON)) {
    console.error(`Python with edge-tts not found at ${PYTHON}. See the setup note in this script.`);
    process.exit(1);
  }
  // Each phrase is recorded once per voice that says it (not in every voice).
  const wanted = new Map<string, Set<keyof typeof VOICES>>();
  for (const { text, voice } of allSpokenTexts(loadCourseFromDisk(), loadCyrillicFromDisk())) {
    const key = clipKey(text);
    if (!key) continue;
    if (!wanted.has(key)) wanted.set(key, new Set());
    wanted.get(key)!.add(voice);
  }
  const keys = [...wanted.keys()].sort();
  const items: Record<string, [string, string]> = {};
  const jobs: Job[] = [];
  for (const name of Object.keys(VOICES)) mkdirSync(join(OUT, name), { recursive: true });

  for (const key of keys) {
    const hash = hashOf(key);
    const voices = [...wanted.get(key)!].sort();
    items[key] = [hash, voices.map((v) => (v === 'nicholas' ? 'n' : 's')).join('')];
    for (const name of voices) {
      const file = join(OUT, name, `${hash}.mp3`);
      if (!existsSync(file)) jobs.push({ voice: VOICES[name], text: toCyrillic(key), file });
    }
  }

  await record(jobs);

  writeFileSync(join(OUT, 'index.json'), JSON.stringify({ version: 2, voices: Object.keys(VOICES), items }) + '\n');

  let pruned = 0;
  if (process.argv.includes('--prune')) {
    for (const name of Object.keys(VOICES) as (keyof typeof VOICES)[]) {
      const used = new Set(keys.filter((k) => wanted.get(k)!.has(name)).map((k) => `${hashOf(k)}.mp3`));
      for (const f of readdirSync(join(OUT, name))) {
        if (!used.has(f) || f.endsWith('.part')) {
          unlinkSync(join(OUT, name, f));
          pruned++;
        }
      }
    }
  }
  console.log(`Audio: ${keys.length} phrases, ${jobs.length} clips recorded, ${pruned} pruned.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
