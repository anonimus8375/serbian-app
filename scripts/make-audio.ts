// Records every Serbian phrase the app speaks with natural neural voices, so the app
// plays a human-sounding clip instead of the device's robotic text-to-speech.
//
//   npm run audio            record what is missing
//   npm run audio -- --prune also delete clips no longer used
//
// Needs Python with edge-tts (one-time setup, see README):
//   python -m venv .venv && .venv/Scripts/python -m pip install edge-tts
// Output: public/audio/<voice>/<hash>.mp3 and public/audio/index.json, committed to git.
// Also content/passage-times.json: where each sentence of a story starts in its clip.
// A recording of one's own can replace any clip (same file name); delete its times with it.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clipKey } from '../src/audio/clipKey.ts';
import { allSpokenTexts, nicholasReads } from '../src/audio/texts.ts';
import { sentencesOf } from '../src/content/passages.ts';
import { loadCourseFromDisk, loadCyrillicFromDisk } from './load-course.ts';
import { toCyrillic } from '../src/engine/cyrillic.ts';
import { sentenceTimes, type SpokenWord } from './sentence-times.ts';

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

/** Times of the sentences of each story line that has several: file hash → voice letter → [start, end] of each. */
type Times = Record<string, Partial<Record<'s' | 'n', [number, number][]>>>;
const TIMES = join(import.meta.dirname, '..', 'content', 'passage-times.json');

/** Works out the sentence times that are missing, and drops those of lines that are gone. */
async function timeSentences(course: ReturnType<typeof loadCourseFromDisk>): Promise<number> {
  const before: Times = existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, 'utf8')) : {};
  const after: Times = {};
  const jobs: { voice: string; text: string; hash: string; letter: 's' | 'n'; file: string; sentences: string[] }[] = [];
  for (const p of course.passages.values())
    for (const l of p.lines) {
      const key = clipKey(l.text);
      const sentences = sentencesOf(key);
      if (sentences.length < 2) continue;
      const hash = hashOf(key);
      after[hash] = {};
      for (const name of nicholasReads(course, l.speaker) ? (['sophie', 'nicholas'] as const) : (['sophie'] as const)) {
        const letter = name === 'sophie' ? 's' : 'n';
        const known = before[hash]?.[letter];
        if (known?.length === sentences.length) after[hash][letter] = known;
        else jobs.push({ voice: VOICES[name], text: toCyrillic(key), hash, letter, file: join(OUT, name, `${hash}.mp3`), sentences: sentences.map(toCyrillic) });
      }
    }
  const problems: string[] = [];
  if (jobs.length) {
    const lines = await new Promise<string[]>((resolve, reject) => {
      const child = spawn(PYTHON, [join(import.meta.dirname, 'word-times.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
      let out = '';
      child.stdout.setEncoding('utf8').on('data', (d: string) => (out += d));
      child.on('error', reject);
      child.on('close', (code) => (code === 0 ? resolve(out.trim().split(/\r?\n/)) : reject(new Error('Timing stopped: run it again.'))));
      child.stdin.end(JSON.stringify(jobs.map(({ voice, text }) => ({ voice, text }))));
    });
    for (const line of lines) {
      const [i, size, words] = JSON.parse(line) as [number, number, SpokenWord[]];
      const job = jobs[i];
      const times = sentenceTimes(job.sentences, words);
      const onDisk = statSync(job.file).size;
      if (size !== onDisk) problems.push(`${job.file}: ${onDisk} bytes, now read in ${size}. Delete the clip to record it again.`);
      else if (typeof times === 'string') problems.push(`${job.file}: ${times}`);
      else after[job.hash][job.letter] = times;
    }
  }
  const sorted = Object.fromEntries(Object.entries(after).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(TIMES, `{\n${Object.entries(sorted).map(([h, t]) => `"${h}":${JSON.stringify(t)}`).join(',\n')}\n}\n`);
  if (problems.length) throw new Error(`No sentence times for ${problems.length} clips:\n  ${problems.join('\n  ')}`);
  return jobs.length;
}

async function main() {
  if (!existsSync(PYTHON)) {
    console.error(`Python with edge-tts not found at ${PYTHON}. See the setup note in this script.`);
    process.exit(1);
  }
  // Each phrase is recorded once per voice that says it (not in every voice).
  const course = loadCourseFromDisk();
  const wanted = new Map<string, Set<keyof typeof VOICES>>();
  for (const { text, voice } of allSpokenTexts(course, loadCyrillicFromDisk())) {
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

  const timed = await timeSentences(course);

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
  console.log(`Audio: ${keys.length} phrases, ${jobs.length} clips recorded, ${pruned} pruned, ${timed} story lines timed.`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
