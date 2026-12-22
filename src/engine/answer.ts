// Answer checking for typed and tile answers.
// Case, punctuation and extra spaces never matter. Missing diacritics
// (c for č/ć, s for š, z for ž, dj or d for đ) are accepted but flagged.

export interface AnswerResult {
  correct: boolean;
  /** True when correct but typed without the right diacritics. */
  accentsOff: boolean;
  /** The accepted answer closest to the input, as written in the content. */
  expected: string;
}

/**
 * Lowercase, drop punctuation, collapse whitespace. Keeps diacritics.
 * An apostrophe inside a word joins it, so "dont" matches "don't" and "štaš" matches "šta'š".
 */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/(?<=\p{L})['’](?=\p{L})/gu, '')
    .replace(/[.,!?;:"'„“”‚‘’«»…()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Removes Serbian diacritics: č ć → c, š → s, ž → z, đ → dj. */
export function foldDiacritics(text: string): string {
  return text.replace(/[čćšžđ]/g, (ch) => ({ č: 'c', ć: 'c', š: 's', ž: 'z', đ: 'dj' })[ch]!);
}

export function checkAnswer(input: string, accepted: readonly string[]): AnswerResult {
  if (accepted.length === 0) throw new Error('checkAnswer needs at least one accepted answer');
  const given = normalize(input);

  const exact = accepted.find((a) => normalize(a) === given);
  if (exact !== undefined) return { correct: true, accentsOff: false, expected: exact };

  // Learners may type "d" for đ as well as "dj".
  const givenFolded = foldDiacritics(given);
  const loose = accepted.find((a) => {
    const folded = foldDiacritics(normalize(a));
    return folded === givenFolded || folded.replaceAll('dj', 'd') === givenFolded.replaceAll('dj', 'd');
  });
  if (loose !== undefined) return { correct: true, accentsOff: true, expected: loose };

  return { correct: false, accentsOff: false, expected: accepted[0] };
}
