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
// Recorded clips come first: `speakNow` plays a pre-recorded natural voice (clips.ts)
// when the phrase has one, and only falls back to device text-to-speech otherwise.

import { getSettings, saveSettings } from '../settings.ts';
import { sentencesOf } from '../content/passages.ts';
import { clipFor, loadClips, playClip, SLOW, stopClip, type NeuralVoice } from './clips.ts';
import { partsOf } from './sentences.ts';

/** The recorded voice in the voice setting. "neural:nicholas", from when he could be chosen, means her too. */
export const RECORDED = 'neural:sophie';
const isRecordedVoice = (uri: string | undefined) => !uri || uri.startsWith('neural:');

export interface VoiceLike {
  lang: string;
  name: string;
  voiceURI?: string;
  localService?: boolean;
}

const PREFERENCE = ['sr', 'hr', 'bs'] as const;

function langPrefix(lang: string): string {
  return lang.toLowerCase().replace('_', '-').split('-')[0];
}

const isLatinVariant = (v: VoiceLike) => /latn|latin/i.test(`${v.lang} ${v.name}`);

/**
 * High-quality voices sound far less robotic: iOS "Enhanced" / "Premium" downloads
 * (voiceURI com.apple.voice.enhanced.* / .premium.*) and Edge's online "Natural" voices.
 */
export const isNaturalVoice = (v: VoiceLike) =>
  /enhanced|premium|natural|neural/i.test(`${v.name} ${v.voiceURI ?? ''}`);

const isSerbianFamily = (v: VoiceLike) =>
  (PREFERENCE as readonly string[]).includes(langPrefix(v.lang));

/** All voices that may read Serbian (sr, hr, bs), best first. */
export function serbianVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  const rank = (v: V) => PREFERENCE.indexOf(langPrefix(v.lang) as (typeof PREFERENCE)[number]);
  const score = (v: V) =>
    (isNaturalVoice(v) ? 4 : 0) + (isLatinVariant(v) ? 2 : 0) + (v.localService ? 1 : 0);
  return voices
    .filter(isSerbianFamily)
    .sort((a, b) => rank(a) - rank(b) || score(b) - score(a));
}

/**
 * Picks the voice for Serbian. A voice the learner chose (by voiceURI) wins if it is
 * still installed. Otherwise sr-* first, then hr-*, then bs-*; within a language a
 * natural-sounding voice wins, then the Latin variant, then on-device voices.
 * Returns undefined when none exists: callers must not fall back to another language.
 */
export function pickSerbianVoice<V extends VoiceLike>(
  voices: readonly V[],
  preferredURI?: string,
): V | undefined {
  const candidates = serbianVoices(voices);
  if (preferredURI) {
    const chosen = candidates.find((v) => (v.voiceURI ?? v.name) === preferredURI);
    if (chosen) return chosen;
  }
  return candidates[0];
}

const synth = (): SpeechSynthesis | undefined =>
  typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis;

let voice: SpeechSynthesisVoice | undefined;
let unlocked = false;
let current: SpeechSynthesisUtterance | undefined;
let problemListener: ((message: string) => void) | undefined;

function refreshVoice(): void {
  const s = synth();
  if (s) voice = pickSerbianVoice(s.getVoices(), getSettings().voiceURI);
}

/**
 * Uses the given voice from now on (stored in settings): RECORDED for the recorded
 * voice (the default), or a device voiceURI.
 */
export function chooseVoice(voiceURI: string | undefined): void {
  saveSettings({ voiceURI });
  refreshVoice();
}

/** False when the learner picked a device voice. */
export const usesRecordings = (): boolean => isRecordedVoice(getSettings().voiceURI);

/** Call once at start-up: voices load asynchronously on most browsers. */
export function initSpeech(): void {
  void loadClips();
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
 * Plays the recorded clip when there is one; otherwise uses the device voice, and stays
 * silent (saying why) when no Serbian, Croatian or Bosnian voice exists.
 */
export interface SpeakOptions {
  slow?: boolean;
  /** Sophie, unless the learner asked for Nicholas in a longer text. */
  voice?: NeuralVoice;
  /** Only this sentence of a longer line (from 0); with `onwards`, from there to the end of the line. */
  part?: number;
  onwards?: boolean;
  /** Said to the end: for a text read line by line. */
  onEnd?: () => void;
  /** Cut off by something else. */
  onCut?: () => void;
}

/** Is there a recording of this phrase? True too when the device voice reads everything. */
export function isRecorded(text: string): boolean {
  return !usesRecordings() || !!clipFor(text);
}

export function speakNow(text: string, opts: SpeakOptions = {}): SpeakResult {
  const clip = usesRecordings() ? clipFor(text, opts.voice) : undefined;
  if (clip) {
    const s = synth();
    if (s && (s.speaking || s.pending)) s.cancel();
    const parts = opts.part === undefined ? undefined : partsOf(text, opts.voice);
    const part = parts?.[opts.part!];
    playClip(clip, {
      speed: opts.slow ? SLOW : getSettings().speed,
      ...(part && { from: part[0], ...(!opts.onwards && { to: part[1] }) }),
      onEnd: opts.onEnd,
      onCut: opts.onCut,
      onStart: () => {
        unlocked = true;
      },
      onFail: (e) => {
        // Not allowed yet (no tap so far): stay silent. Anything else, e.g. offline and
        // not cached: read it with the device voice instead.
        if (e instanceof Error && e.name === 'NotAllowedError') return opts.onCut?.();
        if (speakWithDevice(text, opts) !== 'ok') opts.onCut?.();
      },
    });
    return 'ok';
  }
  return speakWithDevice(text, opts);
}

function speakWithDevice(text: string, opts: SpeakOptions): SpeakResult {
  stopClip();
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return 'unsupported';
  const v = currentVoice();
  if (!v) return 'no-voice';

  if (s.speaking || s.pending) s.cancel();
  if (s.paused) s.resume();

  const sentences = opts.part === undefined ? undefined : sentencesOf(text);
  const u = new SpeechSynthesisUtterance(sentences ? sentences.slice(opts.part, opts.onwards ? undefined : opts.part! + 1).join(' ') : text);
  u.voice = v;
  u.lang = v.lang;
  u.rate = opts.slow ? 0.7 : getSettings().speed;
  u.pitch = 1;
  u.onstart = () => {
    unlocked = true;
  };
  u.onerror = (e) => {
    opts.onCut?.();
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      problemListener?.(`Audio error: ${e.error}. Check the volume and the silent switch.`);
    }
  };
  u.onend = () => {
    if (current !== u) return;
    current = undefined;
    opts.onEnd?.();
  };
  current = u;
  s.speak(u);
  return 'ok';
}

/** Stops whatever is being said. */
export function stopSpeaking(): void {
  stopClip();
  synth()?.cancel();
}

/** Speaks without a tap (e.g. when a new exercise appears), once a tap has unlocked audio. */
export function speakAuto(text: string, opts: SpeakOptions = {}): void {
  if (unlocked) speakNow(text, opts);
}

/** Message for the learner when speakNow could not play. */
export function speakFailureMessage(result: SpeakResult): string | null {
  if (result === 'no-voice') return 'No Serbian voice on this device. See Me → Device check.';
  if (result === 'unsupported') return 'This browser cannot play speech.';
  return null;
}
