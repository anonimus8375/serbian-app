// Pre-recorded clips (natural neural voices now; the native speaker's recordings
// later). public/audio/index.json maps each phrase to a file; see scripts/make-audio.ts.
//
// iOS: the clip must start inside the tap, so the lookup is synchronous (the index
// is loaded at start-up) and one audio element is reused, which keeps it unlocked
// for later automatic playback.

import { clipKey, type NeuralVoice } from './clipKey.ts';

export type { NeuralVoice };

export const NEURAL_VOICES: Record<NeuralVoice, { label: string; note: string }> = {
  sophie: { label: 'Sophie', note: 'female, Serbian' },
  nicholas: { label: 'Nicholas', note: 'male, Serbian' },
};

/** Which recorded voices a phrase has: "n" Nicholas, "s" Sophie. */
const LETTER: Record<NeuralVoice, string> = { nicholas: 'n', sophie: 's' };

interface ClipIndex {
  version: 2;
  voices: NeuralVoice[];
  /** Phrase → [file hash, voices recorded ("n", "s" or "ns")]. */
  items: Record<string, [string, string]>;
}

/** Speed of slow playback. */
const SLOW = 0.75;

let index: ClipIndex | undefined;
let loading: Promise<void> | undefined;
let element: HTMLAudioElement | undefined;
const base = () => import.meta.env.BASE_URL ?? '/';

/** Loads the clip index once; later calls return the same promise. */
export function loadClips(): Promise<void> {
  loading ??= fetch(`${base()}audio/index.json`)
    .then(async (res) => {
      if (res.ok) index = (await res.json()) as ClipIndex;
    })
    .catch(() => {
      // Offline before the first visit: the device voice takes over.
    });
  return loading;
}

/** For tests. */
export function setClipIndex(next: ClipIndex | undefined): void {
  index = next;
}

export function hasClips(voice: NeuralVoice): boolean {
  return !!index?.voices.includes(voice);
}

/**
 * URL of the recorded clip for this text, in the wanted voice if it was recorded in
 * it, otherwise in the other recorded voice (each phrase is recorded once, in the
 * voice of whoever says it).
 */
export function clipFor(text: string, voice: NeuralVoice): string | undefined {
  if (!index) return undefined;
  const key = clipKey(text);
  // A tapped word keeps its capital ("Kako"); glossary words are stored lowercase.
  const item = index.items[key] ?? index.items[key.toLowerCase()];
  if (!item) return undefined;
  const [hash, voices] = item;
  const use = voices.includes(LETTER[voice]) ? voice : voices.includes('n') ? 'nicholas' : 'sophie';
  return `${base()}audio/${use}/${hash}.mp3`;
}

export interface PlayOptions {
  slow?: boolean;
  onStart?: () => void;
  onFail?: (error: unknown) => void;
  /** Played to the end. */
  onEnd?: () => void;
  /** Another clip took over, or everything was stopped. */
  onCut?: () => void;
}

let playing: PlayOptions | undefined;
/** Tells the clip in progress that it is over: another one starts. */
function cut(): void {
  const before = playing;
  playing = undefined;
  before?.onCut?.();
}

/** Plays a clip. Call it synchronously from the tap handler. */
export function playClip(url: string, opts: PlayOptions = {}): void {
  const el = (element ??= new Audio());
  cut();
  playing = opts;
  el.pause();
  el.src = url;
  el.preservesPitch = true;
  el.playbackRate = opts.slow ? SLOW : 1;
  el.onplaying = () => opts.onStart?.();
  el.onended = () => {
    if (playing !== opts) return;
    playing = undefined;
    opts.onEnd?.();
  };
  const played = el.play();
  played?.catch((e: unknown) => {
    // A newer clip interrupted this one: not a failure.
    if (e instanceof Error && e.name === 'AbortError') return;
    opts.onFail?.(e);
  });
}

export function stopClip(): void {
  cut();
  element?.pause();
}

/** Pauses the clip in progress; false if there is none. */
export function pauseClip(): boolean {
  if (!playing) return false;
  element?.pause();
  return true;
}

/** Goes on with a paused clip; false if another one has played since. */
export function resumeClip(): boolean {
  if (!playing || !element) return false;
  void element.play().catch(() => {});
  return true;
}

/** Changes the speed of the clip in progress. */
export function setClipSpeed(slow: boolean): void {
  if (playing && element) element.playbackRate = slow ? SLOW : 1;
}

/** Downloads clips ahead (e.g. for a lesson), so they play instantly and offline. */
export function prefetchClips(texts: string[], voice: NeuralVoice): void {
  const urls = new Set(texts.map((t) => clipFor(t, voice)).filter((u): u is string => !!u));
  for (const url of urls) fetch(url).catch(() => {});
}
