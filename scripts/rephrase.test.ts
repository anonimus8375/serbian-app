// Two verbs joined the other way, ti beside Vi, "nov" beside "novi": what the final check found.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { explain } from '../src/engine/explain.ts';
import { rephrase } from '../src/engine/rephrase.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const make = (prompt: string, model: string) => ({ id: 'x', reviewed: true, type: 'type', direction: 'to-sr', prompt, accepted: [model] }) as Exercise;
const verdict = (prompt: string, model: string, answer: string) => {
  const r = evaluate(make(prompt, model), answer, course);
  return r.correct ? 'right' : r.unsure ? 'unsure' : r.order ? 'order' : 'wrong';
};

describe('two verbs, joined either way', () => {
  it.each([
    ['I have to go.', 'Moram da idem.', 'Moram ići'],
    ["I won't come.", 'Neću doći.', 'neću da dođem'],
    ["I'll work tomorrow.", 'Ja ću raditi sutra.', 'Ja ću da radim sutra'],
    ["I'll buy bread.", 'Kupiću hleb.', 'Ja ću da kupim hleb'],
    ['Can you help me?', 'Možeš li da mi pomogneš?', 'Možete li mi pomoći?'],
    ["I couldn't come.", 'Nisam mogao da dođem.', 'Nisam mogla doći'],
    ['I want to pay.', 'Želim da platim.', 'Hoću platiti'],
  ])('%s: %s = %s', (en, model, answer) => expect(verdict(en, model, answer)).toBe('right'));

  it.each([
    ['I want you to go.', 'Želim da ideš.', 'Želim ići'],
    ['I have to go.', 'Moram da idem.', 'Moram da ići'],
    ['I have to go to school.', 'Moram da idem u školu.', 'Moram ići u školi'],
    ['Can you help me?', 'Možeš li da mi pomogneš?', 'Možeš li da mi pomognete?'],
  ])('%s: %s, not %s', (en, model, answer) => expect(verdict(en, model, answer)).toBe('wrong'));

  it('keeps the little words where they belong', () => expect(verdict('Can you help me?', 'Možeš li da mi pomogneš?', 'Možeš li pomoći mi?')).toBe('order'));
  it('knows "je što" and "je to što", but not everywhere', () => {
    expect(verdict("The worst thing is that I'm late.", 'Najgore je što kasnim.', 'Najgore je to što kasnim')).toBe('right');
    expect(rephrase('Drago mi je što si tu.', "I'm glad you're here.", course.forms)).toEqual([]);
    expect(rephrase('To je to što sam hteo.', "That's what I wanted.", course.forms)).toEqual([]);
  });
  it('leaves a guess alone', () => expect(rephrase('Mora da spava.', 'She must be asleep.', course.forms)).toEqual([]));
  it('explains with the sentence of the course', () => {
    const e = explain(course, make('I have to go.', 'Moram da idem.'), 'Moram da ići');
    expect(e?.shown.map((p) => p.text).join('')).toBe('Moram da idem.');
  });
  it('every sentence written this way is accepted', () => {
    const bad = course.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises)).flatMap((e) =>
      (e.type === 'type' || e.type === 'tiles') && e.direction === 'to-sr' ? e.accepted.flatMap((a) => rephrase(a, e.prompt, course.forms).filter((s) => !evaluate(e, s, course).correct)) : []);
    expect(bad).toEqual([]);
  });
});

describe('a friend and a stranger are not mixed', () => {
  it.each([
    ['Give me bread and milk, please.', 'Dajte mi hleb i mleko, molim vas.', 'Dajte mi hleb i mleko, molim te', 'wrong'],
    ['Give me bread and milk, please.', 'Dajte mi hleb i mleko, molim vas.', 'Daj mi hleb i mleko, molim te', 'right'],
    ["I'm late, sorry!", 'Kasnim, izvini!', 'Izvinite, kasnim', 'right'],
    ['Somebody came to see you.', 'Neko je došao da te vidi.', 'Neko je došao da vas vidi', 'right'],
  ])('%s: %s ← %s is %s', (en, model, answer, want) => expect(verdict(en, model, answer)).toBe(want));
});

describe('a wrong form is wrong, not "maybe right"', () => {
  it.each([
    ['I see this house.', 'Vidim ovu kuću.', 'Vidim ovaj kuću'],
    ['I have two sisters.', 'Imam dve sestre.', 'Imam dva sestre'],
    ["I'm thinking of him.", 'Mislim na njega.', 'Mislim na njim'],
    ['That car is good.', 'Taj auto je dobar.', 'To auto je dobar'],
  ])('%s: %s ← %s', (en, model, answer) => expect(verdict(en, model, answer)).toBe('wrong'));
  it.each([
    ['How are you?', 'Kako si, Ana?', 'Si kako Ana'],
    ["She doesn't like coffee.", 'Ona ne voli kafu.', 'Ona voli ne kafu'],
    ['Where is Una?', 'Gde je Una?', 'Je gde Una'],
    ['Good night!', 'Laku noć!', 'Noć laku'],
    ['Good morning!', 'Dobro jutro!', 'Jutro dobro'],
    ['I like good music.', 'Volim dobru muziku.', 'Volim muziku dobru'],
    ['She has long hair.', 'Ima dugu kosu.', 'Ima kosu dugu'],
    ["That's a strange statement.", 'To je čudna izjava.', 'To je izjava čudna'],
  ])('%s: %s ← %s', (en, model, answer) => expect(verdict(en, model, answer)).toBe('order'));
  it('an adjective may stand apart from its noun', () => {
    expect(verdict('The house is big.', 'Kuća je velika.', 'Velika je kuća')).not.toBe('order');
    expect(verdict('Is dinner ready?', 'Da li je gotova večera?', 'Da li je večera gotova?')).not.toBe('order');
    expect(verdict('My mum is here.', 'Moja mama je ovde.', 'Mama moja je ovde')).not.toBe('wrong');
  });
  it('"nov telefon" and "novi telefon" are both said', () => {
    expect(verdict('She bought a new phone.', 'Kupila je nov telefon.', 'Kupila je novi telefon')).toBe('unsure');
    expect(verdict('The phone is new.', 'Telefon je nov.', 'Telefon je novi')).toBe('wrong');
  });
});
