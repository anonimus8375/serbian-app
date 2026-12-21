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
import { existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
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
  // Write to a temporary file and rename when complete, so an interrupted run never
  // leaves a half-written clip that later runs would skip.
  const partial = `${file}.part`;
  return new Promise<void>((resolve, reject) => {
    const args = ['-m', 'edge_tts', '--voice', voice, '--text', toCyrillic(text), '--write-media', partial];
    const child = spawn(PYTHON, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`edge-tts failed for "${text}": ${err}`))));
  }).then(() => {
    if (statSync(partial).size < 1000) throw new Error(`clip for "${text}" is suspiciously small`);
    renameSync(partial, file);
  });
}

async function main() {
  if (!existsSync(PYTHON)) {
    console.error(`Python with edge-tts not found at ${PYTHON}. See the setup note in this script.`);
    process.exit(1);
  }
  // Each phrase is recorded once per voice that says it (not in every voice).
  const wanted = new Map<string, Set<keyof typeof VOICES>>();
  for (const { text, voice } of allSpokenTexts(loadCourseFromDisk())) {
    const key = clipKey(text);
    if (!key) continue;
    if (!wanted.has(key)) wanted.set(key, new Set());
    wanted.get(key)!.add(voice);
  }
  const keys = [...wanted.keys()].sort();
  const items: Record<string, [string, string]> = {};
  const jobs: (() => Promise<void>)[] = [];
  for (const name of Object.keys(VOICES)) mkdirSync(join(OUT, name), { recursive: true });

  for (const key of keys) {
    const hash = hashOf(key);
    const voices = [...wanted.get(key)!].sort();
    items[key] = [hash, voices.map((v) => (v === 'nicholas' ? 'n' : 's')).join('')];
    for (const name of voices) {
      const file = join(OUT, name, `${hash}.mp3`);
      if (!existsSync(file)) jobs.push(() => record(VOICES[name], key, file));
    }
  }

  let done = 0;
  const total = jobs.length;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      for (let attempt = 1; ; attempt++) {
        try {
          await job();
          break;
        } catch (e) {
          if (attempt >= 4) throw e;
          await new Promise((r) => setTimeout(r, 2000 * attempt)); // the service hiccups now and then
        }
      }
      if (++done % 200 === 0) console.log(`  ${done}/${total} clips…`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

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
  console.log(`Audio: ${keys.length} phrases, ${done} clips recorded, ${pruned} pruned.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
