import { describe, expect, it } from 'vitest';
import { cleanSettings } from '../settings.ts';
import { emptyProgress, UPGRADE } from './progress.ts';
import { isWeak } from './srs.ts';
import { makeBackup, parseProgress, readBackup } from './store.ts';

describe('backup', () => {
  it('round-trips through JSON', () => {
    const backup = makeBackup();
    const back = readBackup(JSON.stringify(backup));
    expect(back.progress).toEqual(backup.progress);
  });

  it('rejects files that are not a backup', () => {
    expect(() => readBackup('not json')).toThrow(/not a Srpski backup/);
    expect(() => readBackup('{"hello": 1}')).toThrow(/not a Srpski backup/);
    expect(() => readBackup('{"app": "srpski", "progress": {"version": 9}}')).toThrow(/damaged/);
  });

  it('leaves out settings that are not what they should be', () => {
    expect(cleanSettings({ sound: false, voiceURI: 'neural:sophie', other: 1 })).toEqual({ sound: false, voiceURI: 'neural:sophie' });
    expect(cleanSettings({ sound: 'yes', voiceURI: 5, speed: 3 })).toEqual({});
    expect(cleanSettings({ speed: 1.15 })).toEqual({ speed: 1.15 });
    expect(cleanSettings(null)).toEqual({});
  });
});

describe('saved progress', () => {
  it('is read back, and damaged text is noticed instead of crashing', () => {
    const p = emptyProgress('2026-12-24');
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
    expect(parseProgress(JSON.stringify(p).slice(0, 40))).toBeNull();
    expect(parseProgress('{"version":9}')).toBeNull();
  });

  it('from before the per-word grading is brought up to date without losing anything', () => {
    const old = {
      version: 1, started: '2026-12-01', xp: 340,
      lessons: { 'a1-01-l1': { first: '2026-12-01', last: '2026-12-02', times: 2, best: 90 } },
      units: { 'a1-01': { done: '2026-12-02' } },
      checkpoints: {},
      days: { '2026-12-01': { xp: 340, lessons: 2, reviews: 1 } },
      cards: {
        'w:dan': { due: 20450, interval: 30, ease: 2.3, reps: 5, lapses: 1, last: 20420 },
        'w:noć': { due: 20430, interval: 1, ease: 2.1, reps: 1, lapses: 2, last: 20429 },
        'w:ćao': { due: 20440, interval: 12, ease: 2.5, reps: 3, lapses: 0, last: 20428 },
      },
      grammarSeen: ['x'], reviewStats: { answered: 10, correct: 8 }, reports: [{ at: 'a', where: 'b', exercise: {}, note: 'c' }],
    };
    const now = parseProgress(JSON.stringify(old))!;
    const { cards, upgraded, ...rest } = now;
    const { cards: before, ...same } = old;
    // Its first conversation is told in two lessons since: whoever did it did both.
    expect(rest).toEqual({ ...same, lessons: { ...same.lessons, 'a1-01-l1b': same.lessons['a1-01-l1'] } });
    expect(upgraded).toBe(UPGRADE);
    for (const [id, c] of Object.entries(before)) expect(cards[id]).toMatchObject(c);
    expect(isWeak(cards['w:dan'])).toBe(false); // right five times since
    expect(isWeak(cards['w:noć'])).toBe(true);
    expect(parseProgress(JSON.stringify(now))).toEqual(now); // only once
    expect(readBackup(JSON.stringify({ app: 'srpski', exportedAt: '', progress: old })).progress).toEqual(now);
  });
});
