// Where each sentence of a longer text starts and ends inside its clip, worked out from the
// times of the words (scripts/word-times.py). Kept in content/passage-times.json.

/** A word as the voice read it: [word, start in seconds, end]. */
export type SpokenWord = [string, number, number];

/** Letters and digits only: the voice's words come without quotes and with their own capitals. */
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** [start, end] of each sentence, in hundredths of a second; or what is wrong. */
export function sentenceTimes(sentences: string[], words: SpokenWord[]): [number, number][] | string {
  const whole = sentences.map(bare);
  const ends: number[] = [];
  whole.reduce((n, s, i) => (ends[i] = n + s.length), 0);
  const text = whole.join('');
  const out: ([number, number] | undefined)[] = sentences.map(() => undefined);
  let at = 0;
  for (const [word, start, stop] of words) {
    // Now and then the service gives a word an absurd length.
    const end = stop - start > 5 ? start + 0.2 : stop;
    const w = bare(word);
    if (!w) continue;
    const found = text.indexOf(w, at);
    // A word that is not where it should be (a number read out, say) is passed over.
    if (found < 0 || found - at > 12) continue;
    at = found + w.length;
    const i = ends.findIndex((e) => found < e);
    const t = out[i];
    if (t) t[1] = Math.round(end * 100);
    else out[i] = [Math.round(start * 100), Math.round(end * 100)];
  }
  const missing = out.findIndex((t) => !t);
  if (missing >= 0) return `no time for “${sentences[missing]}”`;
  const times = out as [number, number][];
  const wrong = times.findIndex(([a, b], i) => b <= a || (i > 0 && a < times[i - 1][1]));
  return wrong >= 0 ? `the times of “${sentences[wrong]}” overlap` : times;
}
