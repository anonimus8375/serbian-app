// Longer texts (content/passages) and similar sounds: what may be written there, what a
// session is made of, and that none of it gets in the way of the path.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { passageId, sentencesOf } from '../src/content/passages.ts';
import { SOUNDS } from '../src/content/sounds.ts';
import { isNameForm } from '../src/content/validate.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { glossKey } from '../src/engine/gloss.ts';
import { nextPassage, passageDone, passageOpen, passageSession, wordCount } from '../src/engine/passages.ts';
import { pathNodes } from '../src/engine/path.ts';
import { seeded } from '../src/engine/random.ts';
import { soundsSession } from '../src/engine/sounds.ts';
import { emptyProgress, finishLesson, type Progress } from '../src/progress/progress.ts';
import { readings } from './grammar-tags.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { compilePassages } from './passage-source.ts';

const dir = new URL('../content/passages/', import.meta.url);
const json = (name: string) => JSON.parse(readFileSync(new URL(`../content/${name}`, import.meta.url), 'utf8'));
const course = loadCourseFromDisk();
const texts = [...course.passages];
const files = new Map(readdirSync(dir).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
const vocab = json('vocab.json') as { id: string; pos: string; lemma: string; unit: string }[];
const characters = json('characters.json') as { id: string; name: string; role?: boolean }[];
const names = characters.filter((c) => !c.role).flatMap((c) => glossKey(c.name).split(' ').slice(-1));
const all = readings(json('forms.json'));
const compile = (sources: Record<string, string>) =>
  compilePassages(new Map(Object.entries(sources)), {
    units: course.units,
    vocab: new Map(vocab.map((v) => [v.id, { pos: v.pos, lemma: v.lemma }])),
    isName: (w) => isNameForm(w, names),
    speakers: new Set(characters.map((c) => c.id)),
    readings: all,
  });

/** As typed on a keyboard without Serbian letters. */
const bare = (sr: string) => sr.toLowerCase().replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/đ/g, 'dj').replace(/[.,!?…„“]/g, '');

/** A real text with one thing changed. */
const FILE = 'a1-36.txt';
const changed = (from: string | RegExp, to: string): string => {
  const source = files.get(FILE)!;
  const out = source.replace(from, to);
  if (out === source) throw new Error(`nothing to change: ${from}`);
  return out;
};
const complaint = (source: string): string => {
  try {
    compile({ [FILE]: source });
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

describe('writing a text', () => {
  it('takes the texts as they are', () => expect(complaint(files.get(FILE)!)).toBe(''));

  const bad: [what: string, source: string, message: string][] = [
    ['a word no lesson has taught yet', changed('Mina je dobro.', 'Mina je dobro. Policija čeka.'), '"Policija"'],
    ['a word explained that the lessons teach', changed('roze = pink', 'roze = pink; muziku = music'), '"muziku" is taught in'],
    ['a word explained that is not in the text', changed('roze = pink', 'roze = pink; zmaj = a dragon'), '"zmaj" is explained but the text does not use it'],
    ['an unknown speaker', changed('prodavacica: Dobar dan!', 'nobody: Dobar dan!'), 'unknown speaker "nobody"'],
    ['a name for somebody who does not speak', changed('cast: prodavacica', 'cast: konobar'), 'konobar does not speak here'],
    ['a line without English', changed(/ = Mina is fine.+/, ''), 'expected "Serbian. = English."'],
    ['a text that is too short', changed(/prodavacica: I još nešto.+\n/, '').replace(/prodavacica: Tata Gorane.+\n/, ''), 'a1 needs 80 to 120'],
    ['dictation the text does not say', changed('dictate: Nosi crvenu', 'dictate: Nosi plavu'), 'the text does not say'],
    ['a question with two wrong answers', changed('| A blue shirt | A white dress', '| A blue shirt'), 'needs 4 different options'],
    ['a proof the text does not contain', changed(/(q ear detail: .+)/, '$1 @ Nosi zelenu haljinu'), 'the text does not say “Nosi zelenu haljinu”'],
    ['a question with nothing in the text to show', changed(/(q ear detail: .+) :: .+/, '$1 :: Everybody knows.'), 'no sentence of the text shows it'],
    ['no question by ear', changed(/q ear /g, 'q '), 'no question by ear'],
    ['a question of a kind there is not', changed('q tone:', 'q mood:'), 'expected "q [ear] gist|detail|inference|tone|intent'],
    ['Cyrillic', changed('Mina je dobro.', 'Mina je dobrо.'), 'standard Serbian in Latin letters only'],
  ];
  it.each(bad)('refuses %s', (_, source, message) => expect(complaint(source)).toContain(message));

  it('lets a known word be explained in another meaning', () => expect(complaint(changed('torba, torbu = a bag', 'torba, torbu = a bag; muziku! = a tune').replace('roze = pink', 'roze = a bag'))).toBe(''));
});

describe('the texts', () => {
  const LEVELS = { a1: [18, 80, 120], a2: [20, 150, 240], b1: [22, 180, 320], b2: [24, 200, 400] } as const;

  it('are 84, spread over the levels, each at a length for its level', () => {
    expect(texts).toHaveLength(84);
    for (const [level, [count, from, to]] of Object.entries(LEVELS)) {
      const here = texts.filter(([u]) => u.startsWith(level));
      expect(here, level).toHaveLength(count);
      for (const [u, t] of here) {
        expect(wordCount(t), u).toBeGreaterThanOrEqual(from);
        expect(wordCount(t), u).toBeLessThanOrEqual(to);
      }
    }
  });

  it('ask four to six questions, at least two of them between the lines', () => {
    for (const [u, t] of texts) {
      expect(t.questions.length, u).toBeGreaterThanOrEqual(4);
      expect(t.questions.length, u).toBeLessThanOrEqual(6);
      expect(t.questions.filter((q) => ['inference', 'tone', 'intent'].includes(q.ask)).length, u).toBeGreaterThanOrEqual(2);
    }
  });

  it('do not give the answer away by its length', () => {
    const far = texts.flatMap(([u, t]) =>
      t.questions
        .filter(({ options: [right, ...wrong] }) => {
          const longest = Math.max(...wrong.map((w) => w.length));
          return right.length > longest * 1.6 && right.length - longest > 10;
        })
        .map((q) => `${u}: ${q.question}`),
    );
    expect(far).toEqual([]);
    // Taking the longest of four must not do much better than guessing.
    const all = texts.flatMap(([, t]) => t.questions);
    const longest = all.filter(({ options: [right, ...wrong] }) => right.length > Math.max(...wrong.map((w) => w.length)));
    expect(longest.length / all.length).toBeLessThan(0.33);
  });

  it('show for every answer the sentences that prove it', () => {
    for (const [u, t] of texts)
      for (const q of t.questions) {
        expect(q.options, `${u}: ${q.question}`).toHaveLength(4);
        for (const [line, sentence] of q.at) expect(sentencesOf(t.lines[line]?.text ?? '')[sentence], `${u}: ${q.question}`).toBeTruthy();
      }
  });

  it('are cut into sentences without losing a letter', () => {
    for (const [, t] of texts) for (const l of t.lines) expect(sentencesOf(l.text).join(' ')).toBe(l.text);
    expect(sentencesOf('Vidiš je? To sam ja. „Ne!“ Pije 3 kafe… i čaj.')).toEqual(['Vidiš je?', 'To sam ja.', '„Ne!“', 'Pije 3 kafe… i čaj.']);
    expect(sentencesOf('P. S. Kupi hleb. Hvala!')).toEqual(['P. S. Kupi hleb.', 'Hvala!']);
  });

  it('have a title of their own and no em dash', () => {
    expect(new Set(texts.map(([, t]) => t.title)).size).toBe(84);
    expect([...files].filter(([, s]) => s.includes('—')).map(([f]) => f)).toEqual([]);
  });
});

describe('a story', () => {
  const run = (u: string) => passageSession(course, u, seeded(7));

  it('is heard before it is read, and written last', () => {
    for (const [u, t] of texts) {
      const { steps, kind, textId } = run(u);
      const shown = steps.map((s) => s.passage!.show);
      expect([kind, textId], u).toEqual(['text', passageId(u)]);
      expect(steps[0].ex.type, u).toBe('passage');
      expect(shown.indexOf('player'), u).toBe(0);
      const read = steps.findIndex((s) => s.ex.type === 'passage' && s.passage!.show === 'text');
      expect(shown.slice(0, read).every((s) => s === 'player'), u).toBe(true);
      const asked = steps.filter((s) => s.ex.type === 'choice');
      expect(asked.map((s) => s.passage!.at), u).toEqual(t.questions.map((q) => q.at));
      expect(steps.slice(-t.dictation.length).every((s) => s.ex.type === 'listen' && s.passage!.show === 'nothing'), u).toBe(true);
    }
  });

  it('keeps the right answer right when the options are mixed', () => {
    const places = new Set<number>();
    for (const [u, t] of texts) {
      run(u)
        .steps.filter((s) => s.ex.type === 'choice')
        .forEach(({ ex }, i) => {
          if (ex.type !== 'choice') return;
          expect(ex.options[ex.correct]).toBe(t.questions[i].options[0]);
          places.add(ex.correct);
        });
    }
    expect(places.size).toBeGreaterThanOrEqual(3);
  });

  it('dictates, and takes answers without accents', () => {
    for (const [u, t] of texts)
      for (const s of run(u).steps.slice(-t.dictation.length)) {
        if (s.ex.type !== 'listen') continue;
        expect(evaluate(s.ex, bare(s.ex.text)).correct, s.ex.text).toBe(true);
        expect(evaluate(s.ex, 'ne znam').correct).toBe(false);
      }
  });

  it('leaves the plan of the reviews alone', () => {
    for (const [u] of texts) expect(run(u).steps.flatMap((s) => s.targets)).toEqual([]);
  });
});

describe('stories and the path', () => {
  const D = '2026-12-26';
  const withUnits = (...ids: string[]): Progress => ({ ...emptyProgress(D), units: Object.fromEntries(ids.map((u) => [u, { done: D }])) as unknown as Progress['units'] });

  it('open after their unit, in order', () => {
    expect(nextPassage(course, emptyProgress(D))).toBeUndefined();
    const p = withUnits('a1-06', 'a1-09');
    expect(passageOpen(p, 'a1-06')).toBe(true);
    expect(passageOpen(p, 'a1-12')).toBe(false);
    expect(nextPassage(course, p)).toBe('a1-06');
  });

  it('are saved as done, and change no step of the path', () => {
    const p = withUnits('a1-06', 'a1-09');
    const after = finishLesson(p, { lessonId: passageId('a1-06'), xp: 10, accuracy: 80, items: [] }, D);
    expect(passageDone(after, 'a1-06')).toBe(true);
    expect(nextPassage(course, after)).toBe('a1-09');
    expect(after.cards).toEqual(p.cards);
    expect(after.units).toEqual(p.units);
    expect(pathNodes(course, after)).toEqual(pathNodes(course, p));
  });

  it('no id of a text is an id of a lesson', () => {
    const lessons = new Set(course.units.flatMap((u) => u.lessons.map((l) => l.id as string)));
    expect(texts.filter(([u]) => lessons.has(passageId(u)))).toEqual([]);
  });
});

describe('similar sounds', () => {
  it('asks twelve times, every group among them', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { steps } = soundsSession(seeded(seed));
      expect(steps).toHaveLength(12);
      for (const g of SOUNDS) {
        const here = steps.filter((s) => s.ex.id.startsWith(`${g.id}-`));
        expect(here.length, g.id).toBeGreaterThan(0);
      }
    }
  });

  it('takes only the word that was said', () => {
    for (const { ex } of soundsSession(seeded(3)).steps) {
      if (ex.type !== 'listen') throw new Error('not a listening question');
      for (const option of ex.options!) expect(evaluate(ex, option).correct, option).toBe(option === ex.text);
    }
  });

  it('compares words that differ', () => {
    for (const g of SOUNDS) for (const [a, , b] of g.pairs) expect(a).not.toBe(b);
  });
});
