// The form table, the grammar tags and the look-backs made from them (content/forms.txt,
// content/grammar-rules.txt): words change the way Serbian changes them, and every card
// comes back in later units with a question that has a clear answer.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { wordsAt } from '../src/content/spiral.ts';
import { sentenceWithMeaning, serbianTexts } from '../src/content/texts.ts';
import { normalize } from '../src/engine/answer.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { paradigm, type Spec } from '../src/engine/forms.ts';
import { seeded } from '../src/engine/random.ts';
import { roundSession, reviewSession, unitReviewSession } from '../src/engine/session.ts';
import { returningIn, returnsOf } from '../src/engine/spiral.ts';
import { emptyProgress, grammarItem } from '../src/progress/progress.ts';
import { dayNumber } from '../src/progress/dates.ts';
import { matches, parseRules, readings } from './grammar-tags.ts';
import { LEAST } from './spiral-source.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { D, progressAt } from './round-helpers.ts';

const json = (name: string) => JSON.parse(readFileSync(new URL(`../content/${name}`, import.meta.url), 'utf8'));
const course = loadCourseFromDisk();
const specs: Record<string, Spec> = json('forms.json');
const all = readings(specs);
const cards = [...course.grammar.keys()];
const lessonNumber = new Map(course.units.flatMap((u) => u.lessons).map((l, i) => [l.id, i]));
const unitNumber = new Map(course.units.map((u, i) => [u.id, i]));

describe('form table', () => {
  const forms = (lemma: string, ask: Record<string, unknown>) =>
    [...paradigm(lemma, specs[lemma])].flatMap(([form, cells]) => (cells.some((c) => Object.entries(ask).every(([k, v]) => c[k as keyof typeof c] === v)) ? [form] : []));

  it.each([
    ['grad', { case: 'dat', num: 'sg' }, 'gradu'],
    ['grad', { case: 'nom', num: 'pl' }, 'gradovi'],
    ['pas', { case: 'acc', num: 'sg' }, 'psa'],
    ['knjiga', { case: 'dat', num: 'sg' }, 'knjizi'],
    ['majka', { case: 'dat', num: 'sg' }, 'majci'],
    ['sestra', { case: 'gen', num: 'pl' }, 'sestara'],
    ['prijatelj', { case: 'ins', num: 'sg' }, 'prijateljem'],
    ['otac', { case: 'gen', num: 'sg' }, 'oca'],
    ['posao', { case: 'gen', num: 'sg' }, 'posla'],
    ['vreme', { case: 'gen', num: 'sg' }, 'vremena'],
    ['noć', { case: 'nom', num: 'pl' }, 'noći'],
    ['ići', { tense: 'past', gender: 'm', num: 'sg' }, 'išao'],
    ['pisati', { tense: 'pres', person: 1, num: 'sg' }, 'pišem'],
    ['moći', { tense: 'pres', person: 1, num: 'sg' }, 'mogu'],
    ['piti', { tense: 'imp', person: 2, num: 'sg' }, 'pij'],
  ])('%s %o is %s', (lemma, ask, form) => {
    expect(forms(lemma, ask)).toContain(form);
  });

  it('explains nearly every word of the course', () => {
    const used = new Set(course.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.flatMap(serbianTexts))).flatMap((t) => normalize(t).split(' ')).filter((w) => /\p{L}/u.test(w)));
    // Words that never change (adverbs, conjunctions, prepositions) are in the word list instead.
    const fixed = new Set((json('vocab.json') as { lemma: string }[]).map((v) => v.lemma.toLowerCase()));
    const unknown = [...used].filter((w) => !all.has(w) && !fixed.has(w));
    expect(unknown.length / used.size).toBeLessThan(0.03);
  });
});

describe('grammar tags', () => {
  const rules = parseRules(readFileSync(new URL('../content/grammar-rules.txt', import.meta.url), 'utf8'), all, new Set());
  const target = (card: string, sentence: string) => matches(rules, sentence, all).flatMap((m) => (m.card === card && m.target !== undefined ? [wordsAt(sentence)[m.target].text] : []));

  it.each([
    ['locative', 'Živim u gradu.', ['gradu']],
    ['direction', 'Idem u školu.', ['školu']],
    ['direction', 'Dođite u subotu!', []],
    ['object-a-u', 'Imam sestru.', ['sestru']],
    ['feeling-adj', 'Učio sam srpski.', []],
    ['im-verbs', 'Dođite kod nas!', []],
    ['past', 'Video sam Marka.', ['Video']],
    ['past', 'Radio je star.', []],
  ])('%s in “%s”', (card, sentence, words) => {
    expect(target(card, sentence)).toEqual(words);
  });

  it('every exercise is tagged only with cards already taught', () => {
    const tags: Record<string, string> = json('tags.json');
    const early = Object.entries(tags).flatMap(([ex, list]) => list.split(' ').filter((c) => course.grammar.get(c)!.unit.id > ex.slice(0, 5)).map((c) => `${ex} ${c}`));
    // An exercise written for a card carries it, wherever it stands; the rules never look ahead.
    expect(early).toEqual([]);
    expect(Object.keys(tags).length).toBeGreaterThan(19_000);
  });
});

describe('look-backs', () => {
  const later = (card: string) => new Set(returnsOf(course, card).map((r) => r.back.host.slice(0, 5)));

  it(`every card comes back in at least ${LEAST} later units, or in all that are left`, () => {
    const short = cards.filter((card) => {
      const left = course.units.length - 1 - unitNumber.get(course.grammar.get(card)!.unit.id)!;
      return later(card).size < Math.min(LEAST, left);
    });
    expect(short).toEqual(['review-a2']); // a summary of the level: no exercise or pattern of its own
    for (const card of cards) for (const unit of later(card)) expect(unit > course.grammar.get(card)!.unit.id).toBe(true);
  });

  it('uses only sentences the learner has met', () => {
    for (const [host] of course.spiral)
      for (const r of returningIn(course, host)) expect(lessonNumber.get(r.lesson.id)!, `${host}: ${r.lesson.id}`).toBeLessThan(lessonNumber.get(host)!);
  });

  it('asks for one word, accepts it, and never shows it in the question', () => {
    const wrong: string[] = [];
    for (const host of course.spiral.keys())
      for (const { ex, back } of returningIn(course, host)) {
        if (back.gap === undefined || ex.type !== 'fill') continue;
        const [answer] = ex.accepted;
        if (!evaluate(ex, answer, course).correct) wrong.push(`${back.card}: ${answer} refused`);
        if (wordsAt(ex.text.replace('___', ' ')).some((w) => w.text.toLowerCase() === answer.toLowerCase())) wrong.push(`${back.card}: ${ex.text} shows ${answer}`);
        if (ex.text.replace('___', answer) !== sentenceWithMeaning(course.units.flatMap((u) => u.lessons).find((l) => l.id === back.lesson)!.exercises.find((e) => e.id === back.ex)!)![0]) wrong.push(`${back.card}: ${ex.text}`);
      }
    expect(wrong).toEqual([]);
  });

  it('come up in round two, in the unit review and in reviews', () => {
    const [host] = [...course.spiral].find(([id]) => id.startsWith('a2-10'))!;
    const unit = course.units.find((u) => u.id === 'a2-10')!;
    const lesson = unit.lessons.find((l) => l.id === host)!;
    const before = course.units.slice(0, unitNumber.get('a2-10')! + 1).flatMap((u) => u.lessons).reduce((p, l) => progressAt(l.id, 1, p), emptyProgress(D));
    const wanted = returningIn(course, host).map((r) => r.back.card!).sort();
    const steps = roundSession(course, unit, lesson, before, D, seeded(1)).steps;
    expect(steps.flatMap((s) => s.lookback ?? []).sort()).toEqual(wanted);
    for (const s of steps.filter((x) => x.lookback)) expect(s.targets).toContain(grammarItem(s.lookback!));
    expect(steps.length).toBeLessThanOrEqual(20);
    expect(unitReviewSession(course, unit, seeded(1), before).steps.filter((s) => s.lookback).length).toBe(2);

    const [card] = wanted;
    const due = { ...before, cards: { [grammarItem(card)]: { due: dayNumber(D), interval: 3, ease: 2.5, reps: 3, lapses: 0, last: dayNumber(D) - 3 } } };
    expect(reviewSession(course, due, D, 'review', seeded(2)).steps.some((s) => s.targets.includes(grammarItem(card)))).toBe(true);
  });
});

describe('gaps', () => {
  const gap = (text: string, translation: string, accepted: string) => ({ id: 'x', type: 'fill' as const, reviewed: true, text, translation, accepted: [accepted] });
  it.each([
    ['Kako ___?', 'How are you?', 'si', 'ste', true],
    ['___ sam.', "I'm tired.", 'Umoran', 'umorna', true],
    ['Jesi li ___, Una?', 'Did you hear, Una?', 'čula', 'čuo', false],
    ['___ pravo, molim Vas.', 'Go straight on, please.', 'Idite', 'idi', false],
    ['Luka mora da ___ auto.', 'Luka has to bring the car back.', 'vrati', 'vratite', false],
    ['Šta ___ mislite?', 'What do you think?', 'vi', 'vam', false],
    ['Živim u ___.', 'I live in the city.', 'gradu', 'grad', false],
  ])('%s (%s): instead of %s, %s', (text, english, right, typed, ok) => {
    const ex = gap(text, english, right);
    expect(evaluate(ex, right, course).correct).toBe(true);
    expect(evaluate(ex, typed, course).correct).toBe(ok);
  });
});
