import { describe, expect, it } from 'vitest';
import { makeBackup, readBackup } from './store.ts';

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
});
