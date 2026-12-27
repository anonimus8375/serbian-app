// A word is yellow the first time ever and never again (src/engine/firstseen.ts).
import { describe, expect, it } from 'vitest';
import { firstSightings } from '../src/engine/firstseen.ts';
import { DIVIDED, emptyProgress, markSeen, upgrade, wordItem, type Progress } from '../src/progress/progress.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const D = '2026-12-27';
const card = { due: 0, interval: 1, ease: 2.5, reps: 1, lapses: 0, last: 0 };
const open = (p: Progress, meanings?: Record<string, string>) => {
  const seen: string[] = [];
  return { seen, ...firstSightings(course, p, (k) => seen.push(k), meanings) };
};

describe('the yellow of a new word', () => {
  it('stays where it was first shown, and only there', () => {
    const { first, seen } = open(emptyProgress(D));
    expect(first('kafa', '0 card')).toBe(true);
    expect(first('kafa', '0 card')).toBe(true); // drawn again, still the same place
    expect(first('kafa', '1 Kafa?/0')).toBe(false); // the next exercise
    expect(first('kafa', '0 card')).toBe(true);
    expect(seen).toEqual(['kafa']);
  });

  it('is not given to other forms of a word already seen, nor to the words of a phrase', () => {
    const { first } = open(emptyProgress(D));
    expect(first('kafa', '0')).toBe(true);
    expect(first('kafu', '1')).toBe(false);
    expect(first('radim', '1')).toBe(true);
    expect(first('radiš', '2')).toBe(false);
    expect(first('dobro jutro', '3')).toBe(true);
    expect(first('jutro', '4')).toBe(false);
    // A card of its own is news, once.
    expect(first('jutro', '5', true)).toBe(true);
    expect(first('jutro', '6', true)).toBe(false);
    expect(first('kafu', '6', true)).toBe(false);
  });

  it('does not come back after a lesson left halfway, or for words with a card', () => {
    const p = markSeen({ ...emptyProgress(D), cards: { [wordItem('kafa')]: card } }, ['zdravo', 'kafa', 'zdravo']);
    expect(p.seen).toEqual(['zdravo']);
    const { first } = open(p);
    expect(first('zdravo', '0')).toBe(false);
    expect(first('kafa', '0')).toBe(false);
    expect(first('kafu', '0')).toBe(false);
    expect(first('hvala', '0')).toBe(true);
    // Once a word has its card, that is what remembers it.
    expect(markSeen({ ...p, cards: { ...p.cards, [wordItem('zdravo')]: card } }, ['hvala']).seen).toEqual(['hvala']);
  });

  it('works for the words of a text that the course does not teach', () => {
    const words = { vetrenjača: 'windmill', vetrenjače: 'windmill', mlinar: 'miller' };
    const a = open(emptyProgress(D), words);
    expect(a.first('vetrenjača', 'list')).toBe(true);
    expect(a.first('vetrenjače', 'text')).toBe(false);
    expect(a.first('mlinar', 'list')).toBe(true);
    const b = open(markSeen(emptyProgress(D), a.seen), words);
    expect(b.first('vetrenjače', 'text')).toBe(false);
    expect(b.first('mlinar', 'list')).toBe(false);
  });
});

describe('conversations told in two lessons', () => {
  it('are both done for whoever did the whole one, and nothing else changes', () => {
    const done = { first: '2026-12-20', last: D, times: 2, best: 100, aced: true };
    const old: Progress = { ...emptyProgress(D), upgraded: 2, xp: 50, cards: { [wordItem('kafa')]: { ...card, made: 1 } }, lessons: { 'a1-01-l1': done, 'a1-01-l2': done, 'a1-04-l1': done, 'b2-01-l1': done } };
    const now = upgrade(old);
    expect(now).toEqual({ ...old, upgraded: 3, lessons: { ...old.lessons, 'a1-01-l1b': done, 'b2-01-l1b': done, 'b2-01-l1c': done } });
    expect(upgrade(now)).toBe(now);
    expect(upgrade({ ...emptyProgress(D), upgraded: 2 }).lessons).toEqual({});
  });

  it('are the ones in the course', () => {
    const extra = course.units.flatMap((u) => u.lessons.map((l) => l.id)).filter((id) => /-l1[b-z]$/.test(id));
    expect(extra).toEqual(DIVIDED.flatMap((u) => (u === 'b2-01' ? [`${u}-l1b`, `${u}-l1c`] : [`${u}-l1b`])));
  });
});
