// Voice selection for Web Speech API text-to-speech.
// iOS ships no Serbian voice; Croatian reads Latin-script Serbian correctly
// in almost all cases, so it is the fallback.

export interface VoiceLike {
  lang: string;
  name: string;
  localService?: boolean;
}

const PREFERENCE = ['sr', 'hr', 'bs'] as const;

function langPrefix(lang: string): string {
  return lang.toLowerCase().replace('_', '-').split('-')[0];
}

/** Picks the best voice for Serbian: sr-* first, then hr-*, then bs-*. */
export function pickSerbianVoice<V extends VoiceLike>(voices: readonly V[]): V | undefined {
  for (const prefix of PREFERENCE) {
    const matches = voices.filter((v) => langPrefix(v.lang) === prefix);
    if (matches.length > 0) {
      // Prefer on-device voices: they work offline.
      return matches.find((v) => v.localService) ?? matches[0];
    }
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

export function speak(text: string, voice: SpeechSynthesisVoice | undefined): void {
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else {
    u.lang = 'sr-RS';
  }
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
