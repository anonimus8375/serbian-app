import { describe, expect, it } from 'vitest';
import { cleanSettings } from '../settings.ts';
import { emptyProgress } from './progress.ts';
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
    expect(cleanSettings({ sound: 'yes', voiceURI: 5 })).toEqual({});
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
});
