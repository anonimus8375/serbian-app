// Text-to-speech for Serbian (Web Speech API).
//
// Voice rule: only sr, hr or bs voices. iOS ships no Serbian voice; Croatian reads
// Latin-script Serbian correctly in almost all cases. Any other language is never
// used: an English voice reading Serbian teaches wrong pronunciation.
//
// iOS Safari rules this module follows:
// - speech must start synchronously inside the tap handler (no await before speak),
// - cancel() right before speak() can swallow the new utterance, so cancel only
//   when something is actually playing,
// - speech without a tap is blocked until one tap has "unlocked" audio,
// - keep a reference to the playing utterance so it is not garbage-collected.
//
// Later, recorded MP3s by the native speaker can take over: `speakNow` is the single
// entry point, so a recording lookup can go in front of the TTS call.

export interface VoiceLike {
  lang: string;
  name: string;
  localService?: boolean;
}

const PREFERENCE = ['sr', 'hr', 'bs'] as const;

function langPrefix(lang: string): string {
  return lang.toLowerCase().replace('_', '-').split('-')[0];
}

const isLatinVariant = (v: VoiceLike) => /latn|latin/i.test(`${v.lang} ${v.name}`);

/**
 * Picks the best voice for Serbian: sr-* first (Latin variant preferred), then
 * hr-*, then bs-*. Within a language, on-device voices win (they work offline).
 * Returns undefined when none exists: callers must not fall back to another language.
 */
export function pickSerbianVoice<V extends VoiceLike>(voices: readonly V[]): V | undefined {
  for (const prefix of PREFERENCE) {
    const matches = voices.filter((v) => langPrefix(v.lang) === prefix);
    if (matches.length === 0) continue;
    const score = (v: V) => (isLatinVariant(v) ? 2 : 0) + (v.localService ? 1 : 0);
    return [...matches].sort((a, b) => score(b) - score(a))[0];
  }
  return undefined;
}

const synth = (): SpeechSynthesis | undefined =>
  typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis;

let voice: SpeechSynthesisVoice | undefined;
let unlocked = false;
let current: SpeechSynthesisUtterance | undefined;
let problemListener: ((message: string) => void) | undefined;

function refreshVoice(): void {
  const s = synth();
  if (s) voice = pickSerbianVoice(s.getVoices());
}

/** Call once at start-up: voices load asynchronously on most browsers. */
export function initSpeech(): void {
  const s = synth();
  if (!s) return;
  refreshVoice();
  s.addEventListener?.('voiceschanged', refreshVoice);
  // Safari 16.4+: play through the media channel, so the silent switch doesn't mute lessons.
  const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (audioSession) audioSession.type = 'playback';
}

/** Gets told about speech errors, so the UI can show them. */
export function onSpeechProblem(listener: (message: string) => void): () => void {
  problemListener = listener;
  return () => {
    if (problemListener === listener) problemListener = undefined;
  };
}

export function currentVoice(): SpeechSynthesisVoice | undefined {
  if (!voice) refreshVoice();
  return voice;
}

/** Resolves the full voice list, waiting for 'voiceschanged' if needed (diagnostics). */
export function loadVoices(timeoutMs = 2000): Promise<SpeechSynthesisVoice[]> {
  const s = synth();
  if (!s) return Promise.resolve([]);
  const now = s.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(s.getVoices());
    s.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

export type SpeakResult = 'ok' | 'no-voice' | 'unsupported';

/**
 * Speaks Serbian text now. Call it directly from a tap handler.
 * Stays silent (and says why) when no Serbian, Croatian or Bosnian voice exists.
 */
export function speakNow(text: string, opts: { slow?: boolean } = {}): SpeakResult {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return 'unsupported';
  const v = currentVoice();
  if (!v) return 'no-voice';

  if (s.speaking || s.pending) s.cancel();
  if (s.paused) s.resume();

  const u = new SpeechSynthesisUtterance(text);
  u.voice = v;
  u.lang = v.lang;
  u.rate = opts.slow ? 0.6 : 0.9;
  u.onstart = () => {
    unlocked = true;
  };
  u.onerror = (e) => {
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      problemListener?.(`Audio error: ${e.error}. Check the volume and the silent switch.`);
    }
  };
  u.onend = () => {
    if (current === u) current = undefined;
  };
  current = u;
  s.speak(u);
  return 'ok';
}

/** Speaks without a tap (e.g. when a new exercise appears), once a tap has unlocked audio. */
export function speakAuto(text: string): void {
  if (unlocked) speakNow(text);
}

/** Message for the learner when speakNow could not play. */
export function speakFailureMessage(result: SpeakResult): string | null {
  if (result === 'no-voice') return 'No Serbian voice on this device. See Me → Device check.';
  if (result === 'unsupported') return 'This browser cannot play speech.';
  return null;
}
