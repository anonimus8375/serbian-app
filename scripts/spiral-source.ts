// Tags every exercise with the grammar cards its Serbian uses, and plans when each card comes
// back in later units: after about 2, 6, 16 and 40 units, in a sentence of those units where
// there is one, otherwise in one of its own.
import { sentenceWithMeaning, taughtTexts } from '../src/content/texts.ts';
import type { Exercise, Lesson, Unit } from '../src/content/schema.ts';
import type { SpiralFile } from '../src/content/spiral.ts';
import { matches, tokens, type Readings, type Rule } from './grammar-tags.ts';

/** Units after its own in which a card comes back. */
export const RETURNS = [2, 6, 16, 40];
/** At least so many later units, wherever there are so many left. */
export const LEAST = 3;
/** Look-backs in one lesson. */
const PER_LESSON = 2;

export interface Tagged {
  /** "a1-08-l2/e3" → cards. */
  tags: Record<string, string[]>;
  spiral: SpiralFile;
}

interface Source {
  unit: number;
  lesson: Lesson;
  /** Place of its lesson in the unit. */
  at: number;
  ex: Exercise;
  sentence: string;
  gap: number;
  /** The word left out. */
  word: string;
  length: number;
  base?: string;
}

export function tagAndPlan(units: readonly Unit[], rules: readonly Rule[], all: Readings): Tagged {
  const unitOf = new Map(units.flatMap((u, i) => u.grammar.map((g) => [g.id, i] as const)));
  for (const r of rules) if (!unitOf.has(r.card)) throw new Error(`content/grammar-rules.txt: there is no card "${r.card}"`);
  const tags: Tagged['tags'] = {};
  const sources = new Map<string, Source[]>([...unitOf.keys()].map((id) => [id, []]));
  const known = new Map<string, ReturnType<typeof matches>>();
  const found = (s: string) => known.get(s) ?? known.set(s, matches(rules, s, all)).get(s)!;

  units.forEach((u, unit) => {
    u.lessons.forEach((lesson, at) => {
      for (const ex of lesson.exercises) {
        const own = new Set(ex.grammar ? [ex.grammar] : []);
        for (const t of taughtTexts(ex)) for (const m of found(t)) if (unitOf.get(m.card)! <= unit) own.add(m.card);
        if (own.size) tags[`${lesson.id}/${ex.id}`] = [...own].sort();
        const whole = sentenceWithMeaning(ex);
        if (!whole) continue;
        const [sentence, english] = whole;
        const ws = tokens(sentence);
        if (ws.length < 2 || ws.length > 11 || /[()=/…]/.test(english + sentence)) continue;
        for (const m of found(sentence)) {
          if (m.target === undefined || unitOf.get(m.card)! > unit || ws.filter((w) => w.word === ws[m.target!].word).length > 1) continue;
          sources.get(m.card)!.push({ unit, lesson, at, ex, sentence, gap: m.target, word: ws[m.target].word, length: ws.length, base: baseOf(ws[m.target].word, all) });
        }
      }
    });
  });

  const load = new Map<string, number>();
  const spiral: SpiralFile = {};
  const last = units.length - 1;
  const taken = new Map<string, number>();
  for (const [card, home] of unitOf) {
    const wanted = RETURNS.map((n) => home + n).filter((n) => n <= last);
    // Near the end of the course there is less room: the units that are left, spread out.
    for (let n = last; wanted.length < LEAST && n > home; n--) if (!wanted.includes(n)) wanted.push(n);
    const own = sources.get(card)!;
    const used = new Set<string>();
    const words = new Set<string>();
    const hostsUsed = new Set<number>([home]);
    for (const want of wanted.sort((a, b) => a - b)) {
      let best: { host: Lesson; unit: number; s: Source; cost: number } | undefined;
      for (const s of own) {
        if (s.unit > want + 3) break;
        // From the units around, or, if none there uses it, from its own.
        const near = s.unit > home && Math.abs(s.unit - want) <= 3;
        if (!near && s.unit !== home) continue;
        for (let unit = Math.max(home + 1, near ? s.unit : want - 1); unit <= Math.min(last, near ? Math.max(s.unit + 1, want) : want + 1); unit++) {
          if (hostsUsed.has(unit)) continue;
          units[unit].lessons.forEach((host, at) => {
            const busy = load.get(host.id) ?? 0;
            // Not in the lesson that has just used the sentence, nor before it.
            if (host.kind !== 'parts' || busy >= PER_LESSON || (unit === s.unit && at <= s.at)) return;
            const cost =
              (near ? 0 : 12) + Math.abs(unit - want) * 2 + busy * 3 + (used.has(s.sentence) ? 60 : 0) + (words.has(s.word) ? 5 : 0) +
              (taken.get(s.sentence) ?? 0) * 4 + Math.max(0, s.length - 7) + (s.base ? 0 : 1) + at / 100;
            if (!best || cost < best.cost) best = { host, unit, s, cost };
          });
        }
      }
      // Sounds, customs, set phrases, or no new sentence left: an exercise of the card's own lesson, as it is.
      const spare = again(units[home], card, used);
      if (best && !(used.has(best.s.sentence) && spare && !used.has(spare.id))) {
        const { s, host, unit } = best;
        (spiral[host.id] ??= []).push([card, `${s.lesson.id}/${s.ex.id}`, s.gap, ...(s.base ? [s.base] : [])].join(' '));
        load.set(host.id, (load.get(host.id) ?? 0) + 1);
        used.add(s.sentence);
        words.add(s.word);
        taken.set(s.sentence, (taken.get(s.sentence) ?? 0) + 1);
        hostsUsed.add(unit);
        continue;
      }
      if (!spare) continue;
      const unit = [want, want + 1, want - 1, want + 2].find((n) => n > home && n <= last && !hostsUsed.has(n));
      const host = unit !== undefined && units[unit].lessons.filter((l) => l.kind === 'parts').sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0];
      if (!host) continue;
      (spiral[host.id] ??= []).push(`${card} ${spare.id}`);
      load.set(host.id, (load.get(host.id) ?? 0) + 1);
      used.add(spare.id).add(spare.sentence ?? spare.id);
      hostsUsed.add(unit!);
    }
  }
  return { tags, spiral: Object.fromEntries(Object.entries(spiral).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) };
}

/** An exercise of the card's own lesson, one not used yet if there is one: first those made for the card, then the lesson's other sentences. */
function again(unit: Unit, card: string, used: ReadonlySet<string>): { id: string; sentence?: string } | undefined {
  const lessons = unit.lessons.filter((l) => l.exercises.some((e) => e.grammar === card && REPEATABLE.has(e.type)));
  const own = lessons.flatMap((l) => l.exercises.filter((e) => e.grammar === card && REPEATABLE.has(e.type)).map((ex) => ({ l, ex })));
  const near = lessons.flatMap((l) => l.exercises.filter((e) => !e.grammar && (e.type === 'tiles' || e.type === 'type') && e.direction === 'to-sr').map((ex) => ({ l, ex })));
  const all = [...own, ...near].map(({ l, ex }) => ({ id: `${l.id}/${ex.id}`, sentence: sentenceWithMeaning(ex)?.[0] }));
  return all.find((x) => !used.has(x.id) && !(x.sentence && used.has(x.sentence))) ?? all[0];
}

const REPEATABLE = new Set(['fill', 'choice', 'tiles', 'type', 'aspect', 'listen', 'match', 'dialogue']);

/** Set words and adverbs that only look like a form of something else. */
const FIXED = new Set('zdravo leti zimi noću danju rado nemoj nemojte nemojmo pravo drago može važi molim hajde brzo kasno malo mnogo sigurno pošto jednom sunčano obično prvo drugo budući'.split(' '));

/** The dictionary form, when the word can only belong to one and changes its form. */
function baseOf(word: string, all: Readings): string | undefined {
  if (FIXED.has(word)) return undefined;
  const r = all.get(word) ?? [];
  const lemmas = new Set(r.map((x) => x.lemma));
  if (lemmas.size !== 1 || r.some((x) => x.cell.kind === 'num' || (x.cell.kind === 'pron' && !x.cell.gender) || x.cell.person !== undefined && x.cell.kind === 'pron')) return undefined;
  const [lemma] = lemmas;
  // Of a noun already in its first form, the dictionary form would be the answer.
  if (lemma.includes(' ') || (lemma === word && r.some((x) => x.cell.kind === 'noun'))) return undefined;
  return lemma;
}
