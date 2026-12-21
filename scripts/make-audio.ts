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
import { loadCourseFromDisk } from './load-course.ts';
import { toCyrillic } from './cyrillic.ts';

const VOICES = {
  sophie: 'sr-RS-SophieNeural',
  nicholas: 'sr-RS-NicholasNeural',
} as const;

const OUT = join(import.meta.dirname, '..', 'public', 'audio');
const PYTHON =
  process.env.EDGE_TTS_PYTHON ??
  join(import.meta.dirname, '..', '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

const hashOf = (key: string) => createHash('sha1').update(key).digest('hex').slice(0, 16);

function record(voice: string, text: string, file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = ['-m', 'edge_tts', '--voice', voice, '--text', toCyrillic(text), '--write-media', file];
    const child = spawn(PYTHON, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`edge-tts failed for "${text}": ${err}`))));
  });
}

async function main() {
  if (!existsSync(PYTHON)) {
    console.error(`Python with edge-tts not found at ${PYTHON}. See the setup note in this script.`);
    process.exit(1);
  }
  const keys = [...new Set(allSpokenTexts(loadCourseFromDisk()).map(clipKey))].filter(Boolean).sort();
  const items: Record<string, string> = {};
  const jobs: (() => Promise<void>)[] = [];

  for (const key of keys) {
    const hash = hashOf(key);
    items[key] = hash;
    for (const [name, voice] of Object.entries(VOICES)) {
      const dir = join(OUT, name);
      mkdirSync(dir, { recursive: true });
      const file = join(dir, `${hash}.mp3`);
      if (!existsSync(file)) jobs.push(() => record(voice, key, file));
    }
  }

  let done = 0;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await job();
      done++;
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));

  writeFileSync(
    join(OUT, 'index.json'),
    JSON.stringify({ version: 1, voices: Object.keys(VOICES), items }, null, 1) + '\n',
  );

  let pruned = 0;
  if (process.argv.includes('--prune')) {
    const used = new Set(Object.values(items).map((h) => `${h}.mp3`));
    for (const name of Object.keys(VOICES)) {
      for (const f of readdirSync(join(OUT, name))) {
        if (!used.has(f)) {
          unlinkSync(join(OUT, name, f));
          pruned++;
        }
      }
    }
  }
  console.log(`Audio: ${keys.length} phrases, ${done} clips recorded, ${pruned} pruned.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
