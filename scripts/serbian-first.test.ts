// Every question needs Serbian, and no session has more than one dialogue, whichever way it is made.
import { describe, expect, it } from 'vitest';
import type { Course } from '../src/content/course.ts';
import type { Exercise } from '../src/content/schema.ts';
import { questionParts } from '../src/content/texts.ts';
import { checkpointSession, isTalk, lessonSession, reviewSession, roundSession, testOutSession, unitReviewSession, type Session } from '../src/engine/session.ts';
import { emptyProgress, wordItem } from '../src/progress/progress.ts';
import { loadCourseFromDisk } from './load-course.ts';
import { newWordsByLesson } from './new-words.ts';
import { dialogueBloat, englishOnly, isEnglishOnly } from './serbian-first.ts';

const course = loadCourseFromDisk();
const has = (k: string) => course.glossary.has(k);
const choice = (question: string, optionsLang: 'sr' | 'en', ...options: string[]) => ({ id: 'e1', type: 'choice', reviewed: true, question, optionsLang, options, correct: 0 }) as Exercise;
const withLessons = (...exercises: Exercise[]) => ({ glossary: course.glossary, units: [{ id: 'a1-99', lessons: [{ id: 'a1-99-l1', exercises }] }] }) as unknown as Course;

describe('questions', () => {
  it('are refused when nothing in them is Serbian', () => {
    expect(isEnglishOnly(choice('What do you order in the café?', 'en', 'Pizza', 'Coffee', 'Nothing, you leave'), has)).toBe(true);
    expect(isEnglishOnly(choice('Who pays?', 'sr', 'Marko', 'Ana', 'Alberto'), has)).toBe(true); // names say nothing
    expect(isEnglishOnly(choice('*Ko časti?*', 'sr', 'Marko', 'Ana', 'Alberto'), has)).toBe(false);
    expect(isEnglishOnly(choice('*Pola osam* What time is it?', 'en', '7:30', '8:30'), has)).toBe(false);
    expect(isEnglishOnly(choice('Which is polite?', 'sr', 'Kako ste?', 'Kako si?'), has)).toBe(false);
    expect(englishOnly(withLessons(choice('Who pays?', 'en', 'Marko', 'Ana')))).toHaveLength(1);
    expect(englishOnly(course)).toEqual([]);
  });

  it('know their Serbian part from their English one', () => {
    expect(questionParts('*Gde je Una?*')).toEqual({ sr: 'Gde je Una?', en: '' });
    expect(questionParts('*Pola osam* What time is it?')).toEqual({ sr: 'Pola osam', en: 'What time is it?' });
    expect(questionParts('Which is polite?')).toEqual({ en: 'Which is polite?' });
  });
});

describe('dialogues', () => {
  it('come once in a lesson, as written and as given', () => {
    const reply = { type: 'dialogue' } as Exercise;
    expect(dialogueBloat(withLessons(reply, reply), [])).toHaveLength(1);
    expect(dialogueBloat(withLessons(reply), [])).toEqual([]);
    expect(dialogueBloat(course, newWordsByLesson(course))).toEqual([]);
  }, 60_000);

  it('come once in any session, with a whole course behind it', () => {
    const progress = emptyProgress('2026-12-22');
    const card = { due: 0, interval: 1, ease: 2.5, reps: 2, lapses: 0, last: 0 };
    for (const k of [...course.glossary.keys()].filter((_, i) => i % 3 === 0)) progress.cards[wordItem(k)] = { ...card };
    for (const u of course.units) for (const l of u.lessons) progress.lessons[l.id] = { best: 100, times: 1, last: '2026-12-22' } as (typeof progress.lessons)[string];
    const bad: string[] = [];
    const check = (name: string, s: Session, most = 1) => {
      const n = s.steps.filter((x) => isTalk(x.ex)).length;
      if (n > most) bad.push(`${name}: ${n}`);
      s.steps.filter((x) => isEnglishOnly(x.ex, has)).forEach((x) => bad.push(`${name}: ${x.key} has no Serbian`));
    };
    course.units.forEach((unit, i) => {
      if (i % 24 && !unit.checkpoint) return;
      for (const lesson of unit.lessons.filter((_, n) => n % 4 === 0)) {
        check(`${lesson.id} again`, roundSession(course, unit, lesson, progress, '2026-12-27'));
        check(`${lesson.id} first`, lessonSession(course, unit, lesson, progress, '2026-12-27'));
      }
      check(`${unit.id} review`, unitReviewSession(course, unit, Math.random, progress));
      check(`${unit.id} jump`, testOutSession(course, unit, Math.random, progress), 0);
      if (unit.checkpoint) check(`${unit.id} checkpoint`, checkpointSession(course, unit), unit === course.units.at(-1) ? 2 : 1);
    });
    for (let i = 0; i < 10; i++) check('review', reviewSession(course, progress, '2026-12-27', i % 2 ? 'weak' : 'review'));
    expect(bad).toEqual([]);
  }, 60_000);
});
