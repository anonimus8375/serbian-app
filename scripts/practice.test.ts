// New sentences for older words (content/practice): what may be written there, how answers
// are judged, and that words really come back and get written.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { womanSpeaks } from '../src/audio/texts.ts';
import { taughtUpTo } from '../src/content/course.ts';
import { practiceExercise } from '../src/content/practice.ts';
import { taughtTexts } from '../src/content/texts.ts';
import { isNameForm } from '../src/content/validate.ts';
import { normalize } from '../src/engine/answer.ts';
import { explain } from '../src/engine/explain.ts';
import { glossKey } from '../src/engine/gloss.ts';
import { isOpen, judge, practiceWords } from '../src/engine/practice.ts';
import { seeded } from '../src/engine/random.ts';
import { reviewSession, roundSession, testOutSession, unitReviewSession, type SessionStep } from '../src/engine/session.ts';
import { dayNumber } from '../src/progress/dates.ts';
import { emptyProgress, isWordItem, itemKey, wordItem, type Progress } from '../src/progress/progress.ts';
import { parseRules, readings } from './grammar-tags.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { compilePractice, MAX_WORDS } from './practice-source.ts';
import { D } from './round-helpers.ts';

const json = (name: string) => JSON.parse(readFileSync(new URL(`../content/${name}`, import.meta.url), 'utf8'));
const course = loadCourseFromDisk();
const items = [...course.practice.values()].flat();
const lessonOf = new Map(course.units.flatMap((unit, n) => unit.lessons.map((lesson) => [lesson.id as string, { unit, lesson, n }] as const)));
const find = (sr: string) => items.find((p) => p.sr[0] === sr)!;

const vocab = json('vocab.json') as { id: string; pos: string; lemma: string; unit: string }[];
const characters = json('characters.json') as { id: string; name: string; role?: boolean }[];
const all = readings(json('forms.json'));
const names = characters.filter((c) => !c.role).flatMap((c) => glossKey(c.name).split(' ').slice(-1));
const compile = (files: Record<string, string>) =>
  compilePractice(new Map(Object.entries(files)), {
    units: course.units,
    vocab: new Map(vocab.map((v) => [v.id, { pos: v.pos, lemma: v.lemma }])),
    isName: (w) => isNameForm(w, names),
    speakers: new Set(characters.map((c) => c.id)),
    rules: parseRules(readFileSync(new URL('../content/grammar-rules.txt', import.meta.url), 'utf8'), all, new Set(vocab.filter((v) => v.pos === 'numeral').map((v) => v.lemma.toLowerCase()))),
    readings: all,
  });

const messageOf = (run: () => unknown): string => {
  try {
    run();
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

describe('writing the sentences', () => {
  // Compiled once, all together: every line is reported by itself.
  const bad: [what: string, file: string, line: string, message: string][] = [
    ['a word no lesson has taught yet', 'a1-06.txt', 'Moja devojka je u bolnici. = My girlfriend is in hospital.', '"bolnici" is not taught by a1-06'],
    ['a word the app does not know in another answer', 'a1-06.txt', 'tell: Say who it is. -> To je moj drug. || To je moj blabla. = That is my friend.', '"blabla" is not taught by a1-06'],
    ['no English', 'a1-06.txt', 'Moj drug je umoran.', 'expected "Serbian. = English."'],
    ['an unknown speaker', 'a1-10.txt', 'ask nobody: Kako si? = How are you? -> Tired. -> Umoran sam. = I am tired.', 'unknown speaker "nobody"'],
    ['a card there is not yet', 'a1-10.txt', 'change some-card: Kako si? = How are you? -> Formal. -> Kako ste? = How are you?', 'no card "some-card" yet'],
    ['more than fits a phone', 'a1-10.txt', 'Moj drug je umoran i moj drug je zauzet i ja. = My friend is tired.', `more than ${MAX_WORDS} words`],
    ['no older word', 'a1-10.txt', 'Da, ja sam. = Yes, I am.', 'brings no older word back'],
  ];
  const files: Record<string, string> = {};
  for (const [, file, line] of bad) files[file] = `${files[file] ?? ''}${line}\n`;
  const report = messageOf(() => compile(files));

  it.each(bad)('refuses %s', (_, file, line, message) => {
    const at = files[file].split('\n').indexOf(line) + 1;
    expect(report.split('\n').some((l) => l.includes(`${file}:${at}: ${message}`))).toBe(true);
  });

  it('refuses a unit that does not exist', () => {
    expect(() => compile({ 'a9-01.txt': 'Zdravo. = Hi.' })).toThrow(/no unit a9-01/);
  });

  it('takes a lookalike for the word it is', () => {
    expect(find('Istorijski trenutak: seo sam na konja!').words).not.toContain('selo');
    expect(items.filter((p) => /\b(Marko|Marku|Luku)\b/.test(p.sr[0])).flatMap((p) => p.words)).not.toContain('marka');
    expect(find('Prugasta kapa, brada, medalja: pobednik!').words).not.toContain('kapi');
    expect(course.formOf).toMatchObject({ reke: 'reka', smete: 'smem' });
    expect(course.formOf.kapu).not.toBe('kapi');
    expect(course.formOf['čim']).toBeUndefined();
  });
});

describe('the sentences', () => {
  it('are there for every unit from the fourth on, in a word lesson of the unit', () => {
    const files = readdirSync(join(import.meta.dirname, '..', 'content', 'practice')).map((f) => f.replace('.txt', ''));
    expect(files.sort()).toEqual(course.units.slice(3).map((u) => u.id));
    expect(items.length).toBeGreaterThanOrEqual(2000);
    expect(items.filter((p) => lessonOf.get(p.host)?.lesson.kind !== 'parts')).toEqual([]);
    expect(new Set(items.map((p) => p.id)).size).toBe(items.length);
  });

  it('are new: none twice, none from the course', () => {
    const reuse = items.filter((p) => p.kind === 'reuse').map((p) => normalize(p.sr[0]));
    expect(reuse.filter((s, i) => reuse.indexOf(s) !== i)).toEqual([]);
    const taught = new Set(course.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.flatMap(taughtTexts))).map(normalize));
    expect(reuse.filter((s) => taught.has(s))).toEqual([]);
  });

  it('accept every answer they list', () => {
    const wrong = items.flatMap((p) => p.sr.filter((s) => !judge(course, p, s).correct).map((s) => `${p.id}: ${s}`));
    expect(wrong).toEqual([]);
  });

  it('practise only words the learner has met by then', () => {
    const early = items.flatMap((p) => {
      const { has } = taughtUpTo(course, lessonOf.get(p.host)!.unit.id);
      return practiceWords(course, p).items.filter((id) => isWordItem(id) && !has(itemKey(id))).map((id) => `${p.id} ${id}`);
    });
    expect(early).toEqual([]);
  });

  it('hint at words of the answer, not of the question', () => {
    expect(find('Zbog posla, u lošem sam raspoloženju.').words).toContain('raspoloženje');
    expect(find('Zbog posla, u lošem sam raspoloženju.').words).not.toContain('tužan');
    // Only answers made of small words or of words on screen have none.
    expect(items.filter((p) => isOpen(p) && !p.words.length).length).toBeLessThan(40);
  });

  it('bring most words back in a later unit', () => {
    // Before them, 3,057 of 4,468 words never came back after their own unit.
    const back = new Set<string>();
    const home = new Map(vocab.map((v) => [v.lemma, v.unit]));
    for (const p of items) for (const w of p.words) if ((home.get(w) ?? 'z') < lessonOf.get(p.host)!.unit.id) back.add(w);
    expect(back.size).toBeGreaterThan(2000);
  });

  it('are read by a woman when a woman speaks', () => {
    expect(womanSpeaks('Izgubila sam kontakt sa njim posle škole.')).toBe(true);
    expect(womanSpeaks('Mesila bih hleb svakog jutra.')).toBe(true);
    for (const s of ['Prodao sam kola.', 'Umio sam se, voda je bila hladna!', 'Porcija je bila mala, još sam gladan.', 'Dok sam popravljao auto, stigla je kiša.']) expect(womanSpeaks(s)).toBe(false);
  });
});

describe('judging a free answer', () => {
  const tell = find('Kasnim deset minuta.');
  const reuse = find('Moj drug je umoran.');

  it('takes the model answer, without diacritics and punctuation too', () => {
    expect(judge(course, tell, 'kasnim deset minuta').correct).toBe(true);
    expect(judge(course, find('Srećan rođendan!'), 'srecan rodjendan').correct).toBe(true);
  });

  it('does not count another good way of saying it', () => {
    const f = judge(course, tell, 'Čekaj, dolazim za deset minuta');
    expect(f.correct).toBe(false);
    expect(f.unsure).toBe(true);
  });

  it('counts a wrong form of the right words, and words that are not Serbian', () => {
    expect(judge(course, tell, 'kasni deset minuta').unsure).toBeFalsy();
    expect(judge(course, tell, 'kasni deset minuta').correct).toBe(false);
    expect(judge(course, tell, 'blah blah').unsure).toBeFalsy();
  });

  it('refuses the sentence or question on screen, typed back', () => {
    expect(items.filter((p) => p.line && (judge(course, p, p.line).correct || judge(course, p, p.line).unsure)).map((p) => p.id)).toEqual([]);
    const una = find('Zabrinuta sam zbog tebe.');
    expect(judge(course, una, 'Zbog tebe sam zabrinut').correct).toBe(false);
    expect(judge(course, una, 'ja sam zabrinuta zbog tebe').correct).toBe(true);
    // ... and says why.
    const why = explain(course, practiceExercise(una), 'Zabrinut sam zbog tebe', undefined, [], una.sr);
    expect(why?.shown.filter((x) => x.off).map((x) => x.text)).toEqual(['Zabrinuta']);
  });

  it('judges a translation as strictly as any other', () => {
    expect(judge(course, reuse, 'Moja drugarica je zauzeta').unsure).toBeFalsy();
  });
});

describe('in the lessons', () => {
  const sample = course.units.filter((_, i) => i % 9 === 5);
  const progress: Progress = { ...emptyProgress(D), lessons: {} };
  for (const u of course.units) for (const l of u.lessons) progress.lessons[l.id] = { first: D, last: D, times: 1, best: 90 };
  const words = new Set(course.units.flatMap((u) => Object.keys(u.glossary)).map((k) => wordItem(glossKey(k))));
  for (const id of words) progress.cards[id] = { due: dayNumber(D) + 9, last: dayNumber(D) - 9, reps: 3, lapses: 0, interval: 18, ease: 2.5 };

  const written = (s: SessionStep) => (s.ex.type === 'type' && s.ex.direction === 'to-sr') || (s.ex.type === 'fill' && !s.ex.options);
  const share = (steps: SessionStep[]) => steps.filter(written).length / steps.filter((s) => !s.meet && s.ex.type !== 'listen').length;
  const rounds = (times: number) =>
    sample.flatMap((u) => u.lessons.filter((l) => l.kind === 'parts').map((l) => roundSession(course, u, l, { ...progress, lessons: { ...progress.lessons, [l.id]: times ? { first: D, last: D, times, best: 90 } : undefined! } }, D, seeded(4))));

  const second = rounds(1);

  it('has the learner write Serbian from memory in more than half of round two', () => {
    expect(share(second.flatMap((s) => s.steps))).toBeGreaterThan(0.5);
  });

  it('leaves the first round as it was: no new sentences', () => {
    expect(rounds(0).flatMap((s) => s.steps).filter((s) => s.practice)).toEqual([]);
  });

  it('brings new sentences in most second rounds, never one twice', () => {
    const found = second.map((s) => s.steps.flatMap((x) => (x.practice ? [x.practice.id] : [])));
    expect(found.filter((ids) => ids.length).length / found.length).toBeGreaterThan(0.9);
    expect(found.filter((ids) => ids.length > 5 || new Set(ids).size < ids.length)).toEqual([]);
  });

  it('has them in unit reviews and never in a jump test', () => {
    for (const u of sample) {
      expect(unitReviewSession(course, u, seeded(2), progress).steps.some((s) => s.practice)).toBe(true);
      expect(testOutSession(course, u, seeded(2), emptyProgress(D)).steps.some((s) => s.practice)).toBe(false);
    }
  });

  it('brings them in the daily review', () => {
    const due: Progress = { ...progress, cards: Object.fromEntries([...words].slice(0, 1500).map((id) => [id, { ...progress.cards[id], due: dayNumber(D) - 2 }])) };
    const steps = [1, 2, 3].flatMap((s) => reviewSession(course, due, D, 'review', seeded(s)).steps);
    expect(steps.some((s) => s.practice)).toBe(true);
  });
});

