import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('prefers an Enhanced or Natural voice over a compact one', () => {
    const picked = pickSerbianVoice([
      { lang: 'hr-HR', name: 'Lana', voiceURI: 'com.apple.voice.compact.hr-HR.Lana', localService: true },
      { lang: 'hr-HR', name: 'Lana', voiceURI: 'com.apple.voice.enhanced.hr-HR.Lana', localService: true },
    ]);
    expect(picked?.voiceURI).toContain('enhanced');
    const edge = pickSerbianVoice([
      v('sr-Latn-RS', 'Microsoft Nicholas Online (Natural) - Serbian (Latin, Serbia)', false),
      v('sr-Latn-RS', 'Some Local Voice', true),
    ]);
    expect(edge?.name).toMatch(/Natural/);
  });

  it('uses the voice the learner chose, if it is still installed', () => {
    const voices = [
      { lang: 'hr-HR', name: 'Lana', voiceURI: 'lana' },
      { lang: 'hr-HR', name: 'Matej', voiceURI: 'matej' },
    ];
    expect(pickSerbianVoice(voices, 'matej')?.name).toBe('Matej');
    expect(pickSerbianVoice(voices, 'gone')?.name).toBe('Lana');
    expect(pickSerbianVoice([v('en-US', 'English', true)], 'English')).toBeUndefined();
  });

  it('returns undefined when nothing suitable exists', () => {
    expect(pickSerbianVoice([v('en-US'), v('ru-RU')])).toBeUndefined();
  });
});

// A fake Web Speech API, to check the iOS-safe calling pattern.
class FakeUtterance {
  voice: unknown;
  lang = '';
  rate = 1;
  onstart: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  text: string;
  constructor(text: string) {
    this.text = text;
  }
}

function installFakeSpeech(voices: ReturnType<typeof v>[]) {
  const fake = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    speak: vi.fn(),
    cancel: vi.fn(),
    resume: vi.fn(),
    addEventListener: vi.fn(),
  };
  vi.stubGlobal('speechSynthesis', fake);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('navigator', {});
  return fake;
}

describe('speakNow / speakAuto', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('speaks synchronously with the Croatian voice (no await before speak)', async () => {
    const fake = installFakeSpeech([v('en-US'), v('hr-HR', 'Lana')]);
    const { speakNow } = await import('./voices.ts');
    expect(speakNow('Zdravo')).toBe('ok');
    expect(fake.speak).toHaveBeenCalledTimes(1);
    const u = fake.speak.mock.calls[0][0] as FakeUtterance;
    expect(u.text).toBe('Zdravo');
    expect(u.lang).toBe('hr-HR');
  });

  it('does not cancel when nothing is playing (Safari can swallow the next utterance)', async () => {
    const fake = installFakeSpeech([v('hr-HR')]);
    const { speakNow } = await import('./voices.ts');
    speakNow('Zdravo');
    expect(fake.cancel).not.toHaveBeenCalled();
  });

  it('cancels the previous utterance when one is still playing', async () => {
    const fake = installFakeSpeech([v('hr-HR')]);
    const { speakNow } = await import('./voices.ts');
    fake.speaking = true;
    speakNow('Zdravo');
    expect(fake.cancel).toHaveBeenCalledTimes(1);
  });

  it('stays silent when only English and Italian voices exist', async () => {
    const fake = installFakeSpeech([v('en-GB'), v('it-IT')]);
    const { speakNow } = await import('./voices.ts');
    expect(speakNow('Zdravo')).toBe('no-voice');
    expect(fake.speak).not.toHaveBeenCalled();
  });

  it('auto-plays only after a tap has started speech once', async () => {
    const fake = installFakeSpeech([v('hr-HR')]);
    const { speakAuto, speakNow } = await import('./voices.ts');
    speakAuto('Kako si?');
    expect(fake.speak).not.toHaveBeenCalled();

    speakNow('Zdravo');
    (fake.speak.mock.calls[0][0] as FakeUtterance).onstart?.();
    speakAuto('Kako si?');
    expect(fake.speak).toHaveBeenCalledTimes(2);
  });

  it('reports real speech errors but not interruptions', async () => {
    const fake = installFakeSpeech([v('hr-HR')]);
    const { speakNow, onSpeechProblem } = await import('./voices.ts');
    const messages: string[] = [];
    onSpeechProblem((m) => messages.push(m));
    speakNow('Zdravo');
    const u = fake.speak.mock.calls[0][0] as FakeUtterance;
    u.onerror?.({ error: 'interrupted' });
    u.onerror?.({ error: 'not-allowed' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/not-allowed/);
  });
});

// A fake <audio> element, to check that recorded clips win over device speech.
class FakeAudio {
  static played: string[] = [];
  src = '';
  static last: FakeAudio;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  currentTime = 0;
  onloadedmetadata: (() => void) | null = null;
  onended: (() => void) | null = null;
  constructor() {
    FakeAudio.last = this;
  }
  preservesPitch = true;
  onplaying: (() => void) | null = null;
  pause = vi.fn();
  play() {
    FakeAudio.played.push(this.src);
    return Promise.resolve();
  }
}

// A story line of four sentences, and the hash its clip is saved under.
const HASH = '000f17046abcc10d';
const LINE = 'four sentences';

describe('recorded clips', () => {
  beforeEach(() => {
    vi.resetModules();
    FakeAudio.played = [];
  });
  afterEach(() => vi.unstubAllGlobals());

  async function setup(settings: Record<string, unknown> = {}) {
    const fake = installFakeSpeech([v('hr-HR', 'Lana')]);
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(settings), setItem: vi.fn() });
    const clips = await import('./clips.ts');
    clips.setClipIndex({ version: 2, voices: ['sophie', 'nicholas'], items: { 'Kako si?': ['abc', 'ns'], kako: ['def', 's'], [LINE]: [HASH, 's'] } });
    const voices = await import('./voices.ts');
    return { fake, voices };
  }

  it('plays Sophie’s recorded clip (the default) instead of device speech', async () => {
    const { fake, voices } = await setup();
    expect(voices.speakNow('Kako si?')).toBe('ok');
    expect(FakeAudio.played).toEqual(['/audio/sophie/abc.mp3']);
    expect(fake.speak).not.toHaveBeenCalled();
  });

  it('finds a capitalised tapped word under its lowercase key', async () => {
    const { voices } = await setup();
    voices.speakNow('Kako');
    expect(FakeAudio.played).toEqual(['/audio/sophie/def.mp3']);
  });

  it('is Sophie for somebody who once chose Nicholas, too', async () => {
    const { voices } = await setup({ voiceURI: 'neural:nicholas' });
    voices.speakNow('Kako si?');
    expect(FakeAudio.played).toEqual(['/audio/sophie/abc.mp3']);
  });

  it('lets Nicholas read when asked, and Sophie what he has not recorded', async () => {
    const { voices } = await setup();
    voices.speakNow('Kako si?', { voice: 'nicholas' });
    voices.speakNow('kako', { voice: 'nicholas' });
    expect(FakeAudio.played).toEqual(['/audio/nicholas/abc.mp3', '/audio/sophie/def.mp3']);
  });

  it('plays at the speed chosen in the settings, and the snail slower than that', async () => {
    const { voices } = await setup({ speed: 1.15 });
    voices.speakNow('Kako si?');
    expect([FakeAudio.last.playbackRate, FakeAudio.last.defaultPlaybackRate]).toEqual([1.15, 1.15]);
    const clips = await import('./clips.ts');
    clips.setClipSpeed(0.85);
    expect(FakeAudio.last.playbackRate).toBe(0.85);
    voices.speakNow('Kako si?', { slow: true });
    clips.setClipSpeed(1);
    expect(FakeAudio.last.playbackRate).toBe(0.75);
  });

  it('keeps a clip for offline use once it has been played', async () => {
    const { voices } = await setup();
    const fetched = vi.fn(() => Promise.resolve());
    vi.stubGlobal('fetch', fetched);
    voices.speakNow('kako');
    FakeAudio.last.onplaying?.();
    FakeAudio.last.onplaying?.();
    expect(fetched.mock.calls).toEqual([['/audio/sophie/def.mp3']]);
  });

  it('plays one sentence out of a longer line, and stops at its end', async () => {
    vi.useFakeTimers();
    const { voices } = await setup();
    const { partsOf, partAt } = await import('./sentences.ts');
    const parts = partsOf(LINE)!;
    expect(parts.length).toBe(4);
    parts.forEach(([a, b], i) => {
      expect(b).toBeGreaterThan(a);
      if (i) expect(a).toBeGreaterThanOrEqual(parts[i - 1][0]);
      expect(partAt(parts, (a + b) / 2)).toBe(i);
    });
    const onEnd = vi.fn();
    voices.speakNow(LINE, { part: 1, onEnd });
    const el = FakeAudio.last;
    el.onloadedmetadata?.();
    expect(el.currentTime).toBe(parts[1][0]);
    vi.advanceTimersByTime(100);
    expect(onEnd).not.toHaveBeenCalled();
    el.currentTime = parts[1][1];
    vi.advanceTimersByTime(100);
    expect(onEnd).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('falls back to the device voice for a phrase with no recording', async () => {
    const { fake, voices } = await setup();
    expect(voices.speakNow('Laku noć!')).toBe('ok');
    expect(FakeAudio.played).toEqual([]);
    expect(fake.speak).toHaveBeenCalledTimes(1);
  });

  it('uses only the device voice when the learner picked one', async () => {
    const { fake, voices } = await setup({ voiceURI: 'Lana' });
    voices.speakNow('Kako si?');
    expect(FakeAudio.played).toEqual([]);
    expect(fake.speak).toHaveBeenCalledTimes(1);
  });
});
