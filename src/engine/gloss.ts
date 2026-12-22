// Splits a sentence into pieces, matching words and multi-word chunks
// ("kako se zoveš", "drago mi je") against a glossary. Longest match wins.

export interface Segment {
  text: string;
  /** Glossary key when this piece is a known word or chunk. */
  key?: string;
}

/** Glossary keys are lowercase, with typographic apostrophes made straight. */
export function glossKey(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
}

const WORD = /\p{L}+(?:['’]\p{L}+)*/gu;

export function segment(text: string, has: (key: string) => boolean, maxWords = 5): Segment[] {
  const words = [...text.matchAll(WORD)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  const out: Segment[] = [];
  let cursor = 0;
  const plain = (to: number) => {
    if (to <= cursor) return;
    const last = out[out.length - 1];
    const piece = text.slice(cursor, to);
    if (last && !last.key) last.text += piece;
    else out.push({ text: piece });
    cursor = to;
  };

  for (let i = 0; i < words.length; ) {
    let matched = 0;
    for (let n = Math.min(maxWords, words.length - i); n >= 1; n--) {
      // Only join words separated by plain spaces: never across punctuation.
      const gapsOk = words.slice(i, i + n - 1).every((w, k) => /^\s+$/.test(text.slice(w.end, words[i + k + 1].start)));
      if (!gapsOk) continue;
      const piece = text.slice(words[i].start, words[i + n - 1].end);
      if (has(glossKey(piece))) {
        plain(words[i].start);
        out.push({ text: piece, key: glossKey(piece) });
        cursor = words[i + n - 1].end;
        matched = n;
        break;
      }
    }
    i += matched || 1;
  }
  plain(text.length);
  return out;
}

/** Glossary keys used in a text, in order of appearance, without repeats. */
export function keysIn(text: string, has: (key: string) => boolean): string[] {
  const keys = segment(text, has).flatMap((s) => (s.key ? [s.key] : []));
  return [...new Set(keys)];
}

export interface Piece extends Segment {
  /** Punctuation touching the word, kept on its line: an opening quote, a comma, "?". */
  before?: string;
  after?: string;
}

/** Hands the punctuation between words to the word it touches, so no line starts with "?". */
export function withPunctuation(segments: Segment[]): Piece[] {
  const out: Piece[] = segments.map((s) => ({ ...s }));
  out.forEach((piece, i) => {
    if (piece.key) return;
    const prev = out[i - 1];
    const next = out[i + 1];
    if (prev?.key) {
      prev.after = /^\S*/.exec(piece.text)![0];
      piece.text = piece.text.slice(prev.after.length);
    }
    if (next?.key) {
      next.before = /\S*$/.exec(piece.text)![0];
      piece.text = piece.text.slice(0, piece.text.length - next.before.length);
    }
  });
  return out;
}
