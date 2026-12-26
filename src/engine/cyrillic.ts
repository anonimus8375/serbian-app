// Latin → Cyrillic Serbian. Used when asking the neural voices to read a phrase (they
// were trained on Cyrillic, so they read it most reliably) and to show the texts of the
// optional Ćirilica module. Nowhere else does the app show Cyrillic.

const PAIRS: [string, string][] = [
  ['lj', 'љ'], ['nj', 'њ'], ['dž', 'џ'],
  ['a', 'а'], ['b', 'б'], ['c', 'ц'], ['č', 'ч'], ['ć', 'ћ'], ['d', 'д'], ['đ', 'ђ'],
  ['e', 'е'], ['f', 'ф'], ['g', 'г'], ['h', 'х'], ['i', 'и'], ['j', 'ј'], ['k', 'к'],
  ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['r', 'р'], ['s', 'с'],
  ['š', 'ш'], ['t', 'т'], ['u', 'у'], ['v', 'в'], ['z', 'з'], ['ž', 'ж'],
];

// Words where the two letters are separate sounds, not one (nad|živeti, in|jekcija).
const SPLIT = /^(nadživ|podžup|odžal|nadžnj|injekc|konjunk|konjug|vanjezi)/i;

function convertWord(word: string): string {
  const split = SPLIT.test(word);
  let out = '';
  for (let i = 0; i < word.length; ) {
    const two = word.slice(i, i + 2);
    const pair = split ? undefined : PAIRS.find(([lat]) => lat.length === 2 && lat === two.toLowerCase());
    const [lat, cyr] = pair ?? PAIRS.find(([l]) => l.length === 1 && l === word[i].toLowerCase()) ?? [word[i], word[i]];
    const src = word.slice(i, i + lat.length);
    out += src === src.toLowerCase() ? cyr : cyr.toUpperCase();
    i += lat.length;
  }
  return out;
}

export function toCyrillic(text: string): string {
  return text.normalize('NFC').replace(/\p{L}+/gu, convertWord);
}

/** True when the text has any Cyrillic letter in it. */
export const hasCyrillic = (text: string) => /[\u0400-\u052f]/.test(text);

/** Cyrillic typing read as Latin: someone with a Serbian keyboard may answer in either. */
export function toLatin(text: string): string {
  return text.replace(/[\u0400-\u052f]/g, (ch) => {
    const lat = PAIRS.find(([, cyr]) => cyr === ch.toLowerCase())?.[0];
    if (!lat) return ch;
    return ch === ch.toLowerCase() ? lat : lat[0].toUpperCase() + lat.slice(1);
  });
}

/** The 30 letters in Latin script, in the order of the Cyrillic alphabet. */
export const AZBUKA = 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ');

/** Splits a Latin text into the letters of the alphabet above ("njiva" → nj i v a). */
export function lettersOf(text: string): string[] {
  const back = new Map(PAIRS.map(([lat, cyr]) => [cyr, lat]));
  return [...toCyrillic(text.toLowerCase())].flatMap((c) => back.get(c) ?? []);
}

/**
 * Handwritten Serbian shapes of the four small letters that change most. Fonts only have
 * the Russian ones (т like m, п like n), so they are built from look-alikes, in italics.
 */
export function handwritten(cyrillic: string): string {
  const shapes: Record<string, string> = { г: 'ı\u0304', д: 'ɡ', п: 'ӣ', т: 'ш\u0304' };
  return cyrillic.replace(/[гдпт]/g, (c) => shapes[c]);
}
