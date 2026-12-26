// Which words the learner knows by a unit, in any form: for the texts written outside the units
// (content/practice and content/passages).
import type { Unit } from '../src/content/schema.ts';
import { glossKey } from '../src/engine/gloss.ts';
import type { Readings } from './grammar-tags.ts';

/** Forms that look like another word: the word meant here, or none where the sentences use both. */
export const MEANT = new Map<string, string>([
  ...'čim marko marku luku pravi pravu spavaću šala gori svoj neki drugom sama samo mora vere'.split(' ').map((w) => [w, ''] as const),
  ...Object.entries({
    dozvoli: 'dozvoliti', kapa: 'kapa', kapu: 'kapa', objavi: 'objaviti', odmori: 'odmoriti', operi: 'oprati',
    provodi: 'provoditi', rastu: 'rasti', šalu: 'šala', sredi: 'srediti', vodi: 'voditi',
  }),
]);

export interface KnownWords {
  /** Unit id → its place in the course. */
  number: Map<string, number>;
  /** Taught word or phrase → the first unit that has it. */
  taught: Map<string, { unit: number; vocab?: string }>;
  /** A word taught by unit `n` of which this is another form. */
  relative: (word: string, n: number) => string | undefined;
  /** For the writer: where the word would be fine. */
  since: (word: string) => string;
}

export function knownWords(units: readonly Unit[], vocab: ReadonlyMap<string, { lemma: string }>, readings: Readings): KnownWords {
  const number = new Map(units.map((u, i) => [u.id as string, i]));
  const taught = new Map<string, { unit: number; vocab?: string }>();
  units.forEach((u, unit) => {
    for (const [k, g] of Object.entries(u.glossary)) if (!taught.has(glossKey(k))) taught.set(glossKey(k), { unit, vocab: g.vocab });
  });
  // Another form of a word already taught: "pije" after "pijem", though "piti" never stood alone.
  const formsOf = new Map<string, { key: string; unit: number; own?: string }[]>();
  for (const [key, t] of taught) {
    if (key.includes(' ')) continue;
    const lemmas = [...new Set((readings.get(key) ?? []).map((r) => r.lemma))];
    // "selo" (village) looks like "sat down" too, but only the village was taught.
    const own = !t.vocab ? undefined : vocab.get(t.vocab)?.lemma;
    for (const lemma of own && lemmas.includes(own) ? [own] : lemmas) (formsOf.get(lemma) ?? formsOf.set(lemma, []).get(lemma)!).push({ key, unit: t.unit, own });
  }
  const relative = (word: string, n: number): string | undefined => {
    const meant = MEANT.get(word);
    const lemmas = meant ? [meant] : [...new Set((readings.get(word) ?? []).map((r) => r.lemma))];
    const direct = lemmas.map(glossKey).find((l) => (taught.get(l)?.unit ?? Infinity) <= n);
    if (direct) return direct;
    return lemmas.flatMap((l) => (formsOf.get(l) ?? []).filter((f) => f.unit <= n && !(meant && f.own === f.key))).sort((a, b) => a.unit - b.unit)[0]?.key;
  };
  /** For the writer: where the word would be fine. */
  const since = (word: string) => {
    const first = taught.has(word) ? word : relative(word, units.length);
    return first ? `, only in ${units[taught.get(first)!.unit].id}` : ', nor later';
  };
  return { number, taught, relative, since };
}
