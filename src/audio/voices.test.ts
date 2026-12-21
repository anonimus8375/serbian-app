import { describe, expect, it } from 'vitest';
import { pickSerbianVoice } from './voices.ts';

const v = (lang: string, name = lang, localService = true) => ({ lang, name, localService });

describe('pickSerbianVoice', () => {
  it('prefers a Serbian voice', () => {
    expect(pickSerbianVoice([v('en-US'), v('hr-HR'), v('sr-RS')])?.lang).toBe('sr-RS');
  });

  it('falls back to Croatian when no Serbian voice exists (iOS)', () => {
    expect(pickSerbianVoice([v('en-US'), v('it-IT'), v('hr-HR')])?.lang).toBe('hr-HR');
  });

  it('accepts underscore and lowercase language tags', () => {
    expect(pickSerbianVoice([v('hr_hr')])?.lang).toBe('hr_hr');
  });

  it('prefers an on-device voice within the same language', () => {
    const picked = pickSerbianVoice([v('hr-HR', 'cloud', false), v('hr-HR', 'local', true)]);
    expect(picked?.name).toBe('local');
  });

  it('prefers the Latin-script Serbian voice over the Cyrillic one', () => {
    const picked = pickSerbianVoice([
      v('sr-RS', 'Nicholas (Cyrillic)'),
      v('sr-Latn-RS', 'Nicholas (Latin)', false),
    ]);
    expect(picked?.lang).toBe('sr-Latn-RS');
  });

  it('never picks English or Italian, even if they are the only voices', () => {
    expect(pickSerbianVoice([v('en-GB'), v('en-US'), v('it-IT')])).toBeUndefined();
  });

  it('returns undefined when nothing suitable exists', () => {
    expect(pickSerbianVoice([v('en-US'), v('ru-RU')])).toBeUndefined();
  });
});
