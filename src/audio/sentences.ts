// Single sentences out of the longer clip of a story line: where each starts and ends
// (content/passage-times.json, made by `npm run audio` from the times of the words).
import times from '../../content/passage-times.json';
import { clipIdOf, type NeuralVoice } from './clips.ts';

const TIMES = times as unknown as Record<string, Partial<Record<'s' | 'n', [number, number][]>>>;

/** A little air around a sentence, in seconds; never into its neighbours. The last word of a short one is timed a little short. */
const BEFORE = 0.06;
const AFTER = 0.25;

/** [start, end] of each sentence in the clip that would be played, in seconds; undefined for a clip that is not a story line of several sentences. */
export function partsOf(text: string, voice?: NeuralVoice): [number, number][] | undefined {
  const clip = clipIdOf(text, voice);
  const found = clip && TIMES[clip.hash]?.[clip.voice === 'nicholas' ? 'n' : 's'];
  return found?.map(([a, b], i) => {
    const next = found[i + 1]?.[0] ?? Infinity;
    const before = found[i - 1]?.[1] ?? 0;
    return [Math.max(before, a - BEFORE * 100) / 100, Math.min(next, b + AFTER * 100) / 100];
  });
}

/** Which sentence is being said at this moment of the clip. */
export function partAt(parts: [number, number][], time: number): number {
  let i = parts.length - 1;
  while (i > 0 && time < parts[i][0]) i--;
  return i;
}
