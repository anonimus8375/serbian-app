// How a word is written when it stands by itself. Glossary keys are lowercase, so names
// and other words with a capital ("Beograd", "Crna Gora") are listed in content/names.json.
import names from '../../content/names.json' with { type: 'json' };

const list = new Map(names.map((n) => [n.toLowerCase(), n]));

/** "beograd" → "Beograd", "u beogradu" → "u Beogradu", "grad" → "grad". */
export const written = (key: string): string => list.get(key) ?? key.replace(/\p{L}+/gu, (word) => list.get(word) ?? word);
