// DESIGN PREVIEW ONLY: the sample grammar card's data (see sample.ts).

/** Present tense of biti: who, short form, negative. */
export const BITI: [string, string, string][] = [
  ['ja', 'sam', 'nisam'],
  ['ti', 'si', 'nisi'],
  ['on / ona / ono', 'je', 'nije'],
  ['mi', 'smo', 'nismo'],
  ['vi', 'ste', 'niste'],
  ['oni / one / ona', 'su', 'nisu'],
];

/** What the table's buttons say aloud: "ja sam", "on nije"… */
export const bitiPhrase = (who: string, form: string) => `${who.split(' ')[0]} ${form}`;
