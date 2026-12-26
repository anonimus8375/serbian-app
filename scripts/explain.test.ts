// Explained mistakes, on the real course: the reason must be true, or there must be none.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { wordsAt } from '../src/content/spiral.ts';
import { fillGap } from '../src/content/texts.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { explain, type Explanation } from '../src/engine/explain.ts';
import { paradigm, readingsOf } from '../src/engine/forms.ts';
import { seeded, shuffle } from '../src/engine/random.ts';
import { readings } from './grammar-tags.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const marked = (e: Explanation | null) => e?.shown.map((p) => (p.off ? `[${p.text}]` : p.text)).join('');
const make = (ex: Partial<Exercise>) => ({ id: 'x', reviewed: true, ...ex }) as Exercise;
const toSerbian = (prompt: string, right: string) => make({ type: 'type', direction: 'to-sr', prompt, accepted: [right] } as Partial<Exercise>);
const write = (prompt: string, right: string, typed: string, unit?: string) => explain(course, toSerbian(prompt, right), typed, unit);

describe('looking a form up', () => {
  it('letter by letter gives the same as the whole table', () => {
    const all = readings(course.forms);
    const bad = [...all].filter(([form, list]) => readingsOf(course.forms, form).length !== list.length).map(([form]) => form);
    expect(bad).toEqual([]);
    expect(readingsOf(course.forms, 'xyz')).toEqual([]);
  });
});

describe('why a form is wrong', () => {
  // English, right, typed, the word marked, part of the reason, the card.
  const cases: [string, string, string, string, string, string?][] = [
    ['I live in a big city.', 'Živim u velikom gradu.', 'Živim u velikom grad', 'gradu', '*u* with the locative, *u velikom gradu*', 'locative'],
    ['I live in a big city.', 'Živim u velikom gradu.', 'zivim u veliki gradu', 'velikom', 'It has to match *gradu* (masculine, locative)'],
    ['I am going to the city.', 'Idem u grad.', 'Idem u gradu', 'grad', 'Where to: *u* with the accusative', 'direction'],
    ['On Saturday I work.', 'U subotu radim.', 'U subota radim', 'subotu', 'For days and times', 'days'],
    ['He is from Italy.', 'On je iz Italije.', 'On je iz Italija', 'Italije', 'After *iz* comes the genitive: *iz Italije*', 'gen-preps'],
    ['I am going with a friend.', 'Idem sa drugom.', 'Idem sa drug', 'drugom', 'takes the instrumental', 'instrumental'],
    ['Five coffees, please.', 'Pet kafa, molim.', 'Pet kafe, molim', 'kafa', 'genitive plural', 'numbers-nouns'],
    ['I have two sisters.', 'Imam dve sestre.', 'Imam dve sestra', 'sestre', 'After 2, 3 and 4', 'numbers-nouns'],
    ['There is no bread.', 'Nema hleba.', 'Nema hleb', 'hleba', 'After *nema*', 'nema-gen'],
    ['A kilo of tomatoes, please.', 'Kilo paradajza, molim.', 'Kilo paradajz, molim', 'paradajza', 'After an amount (*kilo*)', 'genitive-qty'],
    ['I have a brother.', 'Imam brata.', 'Imam brat', 'brata', 'Men and animals', 'acc-people'],
    ['I am watching a series.', 'Gledam seriju.', 'Gledam serija', 'seriju', 'is the object here', 'object-a-u'],
    ['Help Mum!', 'Pomozi mami!', 'Pomozi mama', 'mami', 'the dative, *mami*', 'dative'],
    ["That's my sister's flat.", 'To je stan moje sestre.', 'To je stan moje sestra', 'sestre', '“Of” is the genitive', 'gen-owner'],
    ['This week I work from home.', 'Ove nedelje radim od kuće.', 'Ove nedelja radim od kuće', 'nedelje', '“This week”', 'week-words'],
    ['She has long hair.', 'Ima dugu kosu.', 'Ima duga kosu', 'dugu', 'It has to match *kosu*', 'adjectives-object'],
    ['I like that.', 'Sviđa mi se to.', 'Sviđa me se to', 'mi', '*Mi* is “to me”'],
    ['This is for you.', 'Ovo je za tebe.', 'Ovo je za te', 'tebe', 'only the long form', 'long-forms'],
    ['I live here.', 'Živim ovde.', 'Živiš ovde', 'Živim', 'with *ja* (I) it is *živim*', 'present-groups'],
    ['I work.', 'Radim.', 'Raditi', 'Radim', 'dictionary form', 'present-groups'],
    ['I want to work.', 'Hoću da radim.', 'Hoću da raditi', 'radim', 'After *da* the verb keeps its person', 'da-present'],
    ["I'll work tomorrow.", 'Ja ću raditi sutra.', 'Ja ću radim sutra', 'raditi', 'comes the infinitive', 'future'],
    ['Una has arrived.', 'Una je stigla.', 'Una je stigao', 'stigla', '*Una* is feminine, so *stigla*', 'past-forms'],
    ['I bought bread.', 'Kupio sam hleb.', 'Kupovao sam hleb', 'Kupio', 'done once and finished (perfective)', 'aspect'],
    ['She is taller than me.', 'Ona je viša od mene.', 'Ona je visoka od mene', 'viša', 'compares', 'comparative'],
    ['I want to go home.', 'Hoću da idem kući.', 'Hoću da idem kuća', 'kući', 'without a preposition'],
    ['My name is Ana.', 'Zovem se Ana.', 'Zovem Ana', 'se', 'is missing', 'zvati-se'],
    ['I called you.', 'Zvao sam te.', 'Zvao te', 'sam', 'The past needs its little verb'],
  ];
  it.each(cases)('%s → %s («%s»)', (en, right, typed, word, reason, card) => {
    const e = write(en, right, typed)!;
    expect(marked(e)).toBe(right.replace(word, `[${word}]`));
    expect(e.notes[0].text).toContain(reason);
    if (card) expect(e.notes[0].card).toBe(card);
  });

  it('two words wrong, two reasons', () => {
    const e = write('I am watching a good series.', 'Gledam dobru seriju.', 'Gledam dobra serija')!;
    expect(marked(e)).toBe('Gledam [dobru] [seriju].');
    expect(e.notes.map((n) => n.card)).toEqual(['adjectives-object', 'object-a-u']);
  });

  it('compares with the closest right sentence: a woman’s answer stays a woman’s', () => {
    const e = write('I was tired at home.', 'Bio sam umoran u kući.', 'Bila sam umorna u kuća')!;
    expect(marked(e)).toBe('Bila sam umorna u [kući].');
    expect(marked(write('Where do you live?', 'Gde živiš?', 'Kde živite'))).toBe('[Gde] živite?');
  });

  it('only links to grammar already met', () => {
    expect(write('I live in the city.', 'Živim u gradu.', 'Živim u grad', 'a1-08')!.notes[0].card).toBe('u-places');
    expect(write('I live in the city.', 'Živim u gradu.', 'Živim u grad', 'a1-30')!.notes[0].card).toBe('locative');
    expect(write('He is from Italy.', 'On je iz Italije.', 'On je iz Italija', 'a1-02')!.notes[0].card).toBeUndefined();
  });

  it('a slip of the finger is called that', () => {
    expect(write('I live here.', 'Živim ovde.', 'Žuvim ovde')!.notes[0].text).toContain('spelling');
    expect(write('Marko is at the stop.', 'Marko je na stanici.', 'Marko je na stasici')!.notes[0].text).toContain('spelling');
  });

  it('says nothing when the sentence was not known at all', () => {
    expect(write('I am watching a good series.', 'Gledam dobru seriju.', 'ne znam')!.notes).toEqual([]);
  });
});

describe('false reasons found while reading the results, never again', () => {
  const text = (en: string, right: string, typed: string) => (write(en, right, typed)?.notes ?? []).map((n) => n.text).join(' ');
  it.each([
    ["It's cheaper at the market.", 'Na pijaci je jeftinije.', 'Na pijaci njoj jeftinije', 'her'],
    ['Which floor are you on?', 'Na kom si spratu?', 'Na kom si sprat', 'dative'],
    ["Since I've known you, I've been happy.", 'Otkako te znam, srećan sam.', 'Otkako ta znam, srećan sam', 'several'],
    ["It'll be around thirty degrees.", 'Biće oko trideset stepeni.', 'Biće oči trideset stepeni', 'several'],
    ['The rope is strong.', 'Uže je jako.', 'Uzak je jako', 'compares'],
    ['She has long hair.', 'Ima dugu kosu.', 'Ima duga kosu', 'dative'],
    ["The air conditioning doesn't work.", 'Klima ne radi.', 'Klima ne rada', 'dative'],
    ['Last week I was ill.', 'Prošle nedelje sam bio bolestan.', 'Prošao nedelje sam bio bolestan', 'plural'],
    ['My cousin is fifteen.', 'Moja rođaka ima petnaest godina.', 'Moja rođak ima petnaest godina', 'Men'],
    ['A Turkish coffee, please.', 'Domaća kafa, molim.', 'Domaća kafu, molim', 'subject'],
    ['My heart sank when I heard that.', 'Pala mi je sekira kad sam to čuo.', 'Pala mi je sekira kad bilo to čuo', 'present'],
    ['I took a taxi.', 'Uzeo sam taksi.', 'Uzeo sam taksu', 'dative'],
    ['I want to go home.', 'Hoću da idem kući.', 'Hoću da idem kuća', 'dative'],
    ['As soon as I walked in, everyone shouted.', 'Čim sam ušao, svi su viknuli.', 'Čim sam svirao, svi su viknuli', 'perfective'],
    ['I have to study Serbian every day.', 'Moram da učim srpski svaki dan.', 'Moram da učim srpskom svaki dan', 'dan'],
    ['She is tired.', 'Umorna je.', 'Umorni je', 'masculine'],
    ['When he finished work, he left.', 'Kad je završio posao, otišao je.', 'Kad je završila posao, otišao je', '*Posao* is masculine'],
    ['What would you do if you won a million?', 'Šta bi uradio da dobiješ milion?', 'Šta bi uradilo da dobiješ milion', '*Milion* is masculine'],
    ['I think he is right.', 'Mislim da je u pravu.', 'Mislim da je u pravim', 'takes'],
    ['I arranged the books by colour.', 'Poređala sam knjige po boji.', 'Poređala sam knjige po bojiš', 'goes with'],
    ['Whatever you say, I’m going.', 'Šta god da kažeš, ja idem.', 'Šta god kažeš, ja idem', 'two verbs'],
  ])('%s', (en, right, typed, never) => {
    expect(text(en, right, typed)).not.toContain(never);
  });
});

describe('other kinds of exercise', () => {
  it('a gap: marked in the whole sentence, with the exercise’s own card if there is no better one', () => {
    const e = explain(course, make({ type: 'fill', text: 'Živim u ___ gradu.', translation: 'I live in a big city.', accepted: ['velikom'], options: ['velikom', 'veliki'], grammar: 'case-table' } as Partial<Exercise>), 'veliki')!;
    expect(marked(e)).toBe('Živim u [velikom] gradu.');
    expect(e.notes[0]).toMatchObject({ wrong: 'veliki', right: 'velikom', card: 'case-table' });
  });

  it('dictation, a reply built from tiles, aspect, matching', () => {
    expect(marked(explain(course, make({ type: 'listen', text: 'Idem u grad.', translation: "I'm going to the city.", answer: 'type' } as Partial<Exercise>), 'idem u gradu'))).toBe('Idem u [grad].');
    expect(marked(explain(course, make({ type: 'dialogue', speaker: 'una', line: 'Gde si?', translation: 'x', options: ['Na poslu sam.', 'x'], correct: 0, buildWith: ['posao'] } as Partial<Exercise>), 'na posao sam'))).toBe('Na [poslu] sam.');
    expect(marked(explain(course, make({ type: 'aspect', text: 'Vozi polako i ___.', translation: 'x', options: ['javljaj', 'javi'], correct: 1, why: 'x' } as Partial<Exercise>), 'javljaj'))).toBe('Vozi polako i [javi].');
    expect(explain(course, make({ type: 'match', pairs: [['kuća', 'house'], ['grad', 'city'], ['sto', 'table']] } as Partial<Exercise>), '', undefined, ['grad'])!.notes).toEqual([{ text: '*grad* = city' }]);
  });

  it('into English: the word behind the missing one, and who the verb is about', () => {
    const en = (prompt: string, right: string, typed: string) => explain(course, make({ type: 'type', direction: 'to-en', prompt, accepted: [right] } as Partial<Exercise>), typed)!;
    const books = en('Volim knjige.', 'I love books.', 'I love cars');
    expect(marked(books)).toBe('I love [books].');
    expect(books.notes[0].text).toBe('*Knjige* means “books”.');
    expect(en('Radim u gradu.', 'I work in the city.', 'We work in the city').notes[0].text).toContain('*Radim* goes with *ja* (I)');
  });
});

describe('nouns whose forms were wrong', () => {
  it.each([['vest', 'vestima'], ['vesti', 'vestima'], ['grudi', 'grudima'], ['članak', 'članka'], ['orkestar', 'orkestra'], ['komunizam', 'komunizmu'], ['presto', 'prestola']])('%s: %s', (lemma, form) => expect([...paradigm(lemma, course.forms[lemma]).keys()]).toContain(form));
  it('no *vestama*, *stvarama*', () => expect(['vestama', 'stvarama', 'grudama', 'članaka'].filter((w) => readingsOf(course.forms, w).some((r) => !(w === 'članaka' && r.cell.num === 'pl')))).toEqual([]));
});

describe('what the form that was written is for', () => {
  const why = (model: string, english: string, answer: string) => write(english, model, answer)?.notes[0]?.text ?? '';
  it.each([
    ['Imam termin u deset.', 'I have an appointment at ten.', 'Imam terminom u deset', '*Terminom* is the instrumental (“with”, “by”). Nothing here asks for it: *termin*.'],
['Mentalitet je drugačiji.', 'The mentality is different.', 'Mentalitetima je drugačiji', '*Mentalitetima* is the plural for “to”, “in” and “with”. Nothing here asks for it: *mentalitet*.'],
    ['Video sam ga juče.', 'I saw him yesterday.', 'Video si ga juče', '*Si* goes with *ti* (you); with *ja* (I) it is *sam*.'],
    ['Idem na posao.', "I'm going to work.", 'Ide na posao', '*Ide* goes with *on, ona* (he, she, it); with *ja* (I) it is *idem*.'],
    ['Radim od kuće.', 'I work from home.', 'Radićeš od kuće', '*Radićeš* is the future, “will”; here it is *radim*.'],
    ['To je ljubomora.', "It's jealousy.", 'Tom je ljubomora', 'In “that is” the word is always *to*, whatever follows.'],
    ['Zaljubio sam se.', 'I fell in love.', 'Zaljubio sam sebe', 'The verb goes with the short *se*.'],
    ['Ja sam podstanar.', 'I rent my place.', 'Mene sam podstanar', '*Ja* is who the sentence is about; *mene* is for “me”.'],
    ['Supa je bljutava.', 'The soup is bland.', 'Supa je bljutavom', 'What something *is* like stays in the basic case, the nominative: *bljutava*.'],
  ])('%s ← %s %s', (model, english, answer, text) => expect(why(model, english, answer)).toBe(text));
  it('says nothing where the other form may be meant', () => {
    // Some bread; and an adverb is no "what it is like".
    expect(why('Kupujem hleb.', "I'm buying bread.", 'Kupujem hleba')).toBe('');
    expect(why('Park je dobro osvetljen.', 'The park is well lit.', 'Park je dobrom osvetljen')).not.toContain('nominative');
  });
});

describe('the whole course', () => {
  it('any form in place of another: the sentence shown is a right one, reasons quote it, cards exist', () => {
    const rng = seeded(7);
    const bad: string[] = [];
    let explained = 0;
    const all = course.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((ex) => [u.id, ex] as const)));
    for (const [unit, ex] of shuffle(all, rng)) {
      const sentence = ex.type === 'fill' ? fillGap(ex.text, ex.accepted[0]) : (ex.type === 'type' || ex.type === 'tiles') && ex.direction === 'to-sr' ? ex.accepted[0] : ex.type === 'listen' ? ex.text : undefined;
      if (!sentence) continue;
      const places = wordsAt(sentence).filter((w) => readingsOf(course.forms, w.text.toLowerCase()).length);
      const w = places[Math.floor(rng() * places.length)];
      if (!w) continue;
      const { lemma } = readingsOf(course.forms, w.text.toLowerCase())[0];
      const spec = course.forms[lemma];
      if (!spec) continue;
      const other = shuffle([...paradigm(lemma, spec).keys()], rng)[0];
      const typed = sentence.slice(0, w.at) + other + sentence.slice(w.at + w.text.length);
      const task = ex.type === 'fill' ? make({ type: 'type', direction: 'to-sr', prompt: ex.translation, accepted: [sentence] } as Partial<Exercise>) : ex;
      if (ex.type === 'listen' && ex.answer === 'pick') continue;
      if (evaluate(task, typed, course).correct) continue;
      const e = explain(course, task, typed, unit)!;
      const whole = e.shown.map((p) => p.text).join('');
      if (!evaluate(task, whole, course).correct) bad.push(`shown as right but refused: ${whole}`);
      for (const n of e.notes) {
        if (n.text) explained++;
        if (n.text.includes('undefined') || /\*\s*\*|“”/.test(n.text)) bad.push(`${typed}: ${n.text}`);
        if (n.wrong && n.wrong.toLowerCase() === n.right?.toLowerCase()) bad.push(`${typed}: same word`);
        if (n.card && (course.grammar.get(n.card)?.unit.id ?? 'z') > unit) bad.push(`${typed}: card ${n.card} not met yet`);
      }
    }
    expect(bad.slice(0, 20)).toEqual([]);
    expect(explained).toBeGreaterThan(5500);
  });
});
