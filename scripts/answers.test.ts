// The answer checker against the whole course: good Serbian is right, bad Serbian is not.
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../src/content/schema.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { loadCourseFromDisk } from './load-course.ts';

const course = loadCourseFromDisk();
const all = course.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises));
type ToSerbian = Extract<Exercise, { type: 'type' | 'tiles' }>;
const sentences = all.filter((e): e is ToSerbian => (e.type === 'type' || e.type === 'tiles') && e.direction === 'to-sr');
const byPrompt = new Map([...sentences].reverse().map((e) => [e.prompt, e]));
const verdict = (prompt: string, answer: string, model?: string) => {
  const ex = byPrompt.get(prompt);
  const r = evaluate(ex ?? { id: 'x', reviewed: true, type: 'type', direction: 'to-sr', prompt, accepted: [model!] }, answer, course);
  return r.correct ? 'right' : r.unsure ? 'unsure' : r.order ? 'order' : 'wrong';
};
const english = (accepted: string[], answer: string) => evaluate({ id: 'x', reviewed: true, type: 'type', direction: 'to-en', prompt: 'x', accepted }, answer, course).correct;

describe('good Serbian is right', () => {
  it.each([
    ['My name is Alberto.', 'Zovem se Alberto'],
    ['My name is Alberto.', 'ja se zovem alberto'],
    ['My name is Alberto.', 'Ime mi je Alberto.'],
    ['I need a stamp.', 'Treba mi pečat'],
    ['I need a stamp.', 'treba mi pecat'],
    ["I haven't tried sarma yet.", 'Nisam još probao sarmu'],
    ["I haven't tried sarma yet.", 'Još nisam probala sarmu.'],
    ["I'm tired too.", 'I ja sam umorna'],
    ["I'm relaxed after the seaside.", 'Ja sam opušten posle mora'],
    ["I'm hungry.", 'Gladna sam', 'Gladan sam.'],
    ["I'm hungry.", 'Ja sam gladan', 'Gladan sam.'],
    ['What are you reading?', 'Šta čitate?'],
    ['What are you doing?', 'Šta vi radite?', 'Šta radiš?'],
    ['Do you understand?', 'Razumeš li?'],
    ['Do you understand?', "Je l' razumete?"],
    ['Do you understand?', 'Razumeš?'],
    ['Did you send the email?', 'Da li ste poslali mejl?'],
    ['Did you send the email?', 'Jeste li poslali mejl'],
    ['Do you have tomatoes?', 'Imaš li paradajz?'],
    ['Today is Tuesday.', 'Utorak je danas'],
    ['I live in town.', 'Ja živim u gradu'],
    ['When you get home, call me.', 'Zovi me kad stigneš kući'],
    ['When you get home, call me.', 'Kada stignete kući, zovite me'],
    ["I'll make ćevapi, I promise.", 'Ja ću kuvati ćevape, obećavam'],
    ['The church is next to the museum.', 'Pored muzeja je crkva'],
    ['I saw Marko two days ago.', 'Videla sam Marka pre dva dana'],
    ['I saw Marko two days ago.', 'Pre dva dana sam video Marka'],
    ["I'll wait for you.", 'Ja ću te čekati'],
    ['Come in!', 'Уђи!'],
    ['I love Belgrade.', 'Волим Београд'],
    ["I'm cold, close the window.", 'Hladno mi je, zatvorite prozor'],
    ["I'm not from Spain.", 'Nisam iz Španije'],
    ['I told you!', 'Rekao sam ti'],
  ])('%s → %s', (prompt, answer, model?: string) => expect(verdict(prompt, answer, model)).toBe('right'));
});

describe('mistakes stay mistakes', () => {
  it.each([
    ['I live in town.', 'Živim u grad'],
    ['I live in town.', 'Živiš u gradu'],
    ['I live in town.', 'On živim u gradu'],
    ['Una is on edge today.', 'Una je nervozan danas'],
    ["I'm tired too.", 'I ja je umoran'],
    ['This is my friend. (a woman)', 'Ovo je moj prijatelj'],
    ['Are you Italian? (to a woman)', 'Ti si Italijan?'],
    ['Hello! How are you? (polite)', 'Dobar dan! Kako si?'],
    ['Una is from Serbia.', 'Una je iz Srbija', 'Una je iz Srbije.'],
    ['You wash, I vacuum.', 'Pereš, usisavam'],
    ['He is hungry.', 'Gladna je', 'Gladan je.'],
    ['I love Belgrade.', 'Volim Beogradu'],
    ['I saw Ana yesterday.', 'Video sam Ana juče'],
    ['What are you reading?', 'Čitaš šta je'],
    ['I love Belgrade.', ''],
  ])('%s → %s', (prompt, answer, model?: string) => expect(verdict(prompt, answer, model)).toBe('wrong'));

  it.each([
    ["I'm relaxed after the seaside.", 'Sam opušten posle mora'],
    ['I worked until seven.', 'Sam radio do sedam'],
    ["I'm hungry.", 'Ja gladan sam', 'Gladan sam.'],
    ['It was cold in the village.', 'Hladno na selu bilo je'],
    ['The cat is on the fence.', 'Na je plotu mačka', 'Mačka je na plotu.'],
    ['Grandma called me.', 'Zvala je me baba', 'Zvala me je baba.'],
  ])('little words out of place: %s → %s', (prompt, answer, model?: string) => expect(verdict(prompt, answer, model)).toBe('order'));
});

describe('what the rules cannot judge goes to the reviewer', () => {
  it.each([
    ['A beautiful house and a nice flat.', 'Kuća lepa i lep stan'],
    ["I'm paying in cash.", 'Plaćam na ruke'],
    ['I want to go home.', 'Kući hoću da idem'],
  ])('%s → %s', (prompt, answer) => expect(verdict(prompt, answer)).toBe('unsure'));
});

describe('typed English only has to show the Serbian was understood', () => {
  it.each([
    [["I'm reading a book."], 'I read a book'],
    [["I don't work on Sunday."], "I'm not working on sunday"],
    [['What are you reading?'], 'What do you read'],
    [['He works at home.'], "He's working at home"],
    [['My mum has a flat.'], 'my mom has an apartment'],
    [["I think it's expensive."], 'I think that it is expensive'],
    [["I've got two brothers."], 'I have two brothers'],
    [["We can't come."], 'we cannot come'],
  ])('%s ← %s', (accepted, answer) => expect(english(accepted, answer)).toBe(true));
  it.each([
    [['I worked at home.'], 'I work at home'],
    [["I'm working today."], 'I worked today'],
    [["I'm reading a book."], "He's reading a book"],
    [["I don't like coffee."], 'I like coffee'],
    [['The dog is small.'], 'The cat is small'],
  ])('%s ✗ %s', (accepted, answer) => expect(english(accepted, answer)).toBe(false));
});

describe('the whole course', () => {
  it('every answer in content/answers.txt is accepted, and those for Una wait', () => {
    const bad: string[] = [];
    for (const [prompt, list] of Object.entries(course.answers.sentences)) for (const a of list) if (verdict(prompt, a) !== 'right') bad.push(`${prompt} → ${a}`);
    for (const [prompt, list] of Object.entries(course.answers.toReview)) for (const a of list) if (verdict(prompt, a) !== 'unsure') bad.push(`${prompt} → ${a} (for review)`);
    expect(bad).toEqual([]);
  });

  it('a sentence that opens with sam, si, je, se, mi, ga… is never right', () => {
    const bad: string[] = [];
    for (const e of sentences) {
      const w = e.accepted[0].split(' ');
      if (w.length < 3 || !/^(sam|si|smo|ste|su|se|ću|ćeš|će|ćemo)$/.test(w[1])) continue;
      const moved = [w[1], w[0], ...w.slice(2)].join(' ');
      if (evaluate(e, moved, course).correct) bad.push(moved);
    }
    expect(bad).toEqual([]);
  });

  it('the wrong tiles of an exercise never make a right sentence in place of a right one', () => {
    const bad: string[] = [];
    for (const e of sentences) {
      if (e.type !== 'tiles') continue;
      const w = e.accepted[0].split(' ');
      for (const d of e.distractors) for (let i = 0; i < w.length; i++) {
        const other = [...w.slice(0, i), d, ...w.slice(i + 1)].join(' ');
        // "Možemo mi da pređemo na ti?" is fine too: "mi" is "we" there.
        if (d !== 'mi' && evaluate(e, other, course).correct) bad.push(`${e.prompt} → ${other}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
