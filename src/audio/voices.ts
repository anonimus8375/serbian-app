// Voice selection for Web Speech API text-to-speech.
// iOS ships no Serbian voice; Croatian reads Latin-script Serbian correctly
// in almost all cases, so it is the fallback. Any other language is never used:
// an English voice reading Serbian teaches wrong pronunciation.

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

/** Resolves the voice list, waiting for the async 'voiceschanged' event if needed. */
export function loadVoices(timeoutMs = 2000): Promise<SpeechSynthesisVoice[]> {
  if (typeof speechSynthesis === 'undefined') return Promise.resolve([]);
  const now = speechSynthesis.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

let cached: Promise<SpeechSynthesisVoice | undefined> | undefined;

/** The Serbian-capable voice on this device, looked up once. */
export function getSerbianVoice(): Promise<SpeechSynthesisVoice | undefined> {
  cached ??= loadVoices().then(pickSerbianVoice);
  return cached;
}

/**
 * Speaks Serbian text. Returns false (and stays silent) when the device has no
 * Serbian, Croatian or Bosnian voice.
 */
export async function speak(text: string, opts: { slow?: boolean } = {}): Promise<boolean> {
  const voice = await getSerbianVoice();
  if (!voice || typeof speechSynthesis === 'undefined') return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = opts.slow ? 0.6 : 0.9;
  speechSynthesis.speak(u);
  return true;
}
