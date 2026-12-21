// Latin → Cyrillic Serbian, used only when asking the neural voices to read a phrase:
// they were trained on Cyrillic, so they read it most reliably. The app never shows
// Cyrillic; this output only goes to the speech service.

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
