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
}

/** Plays a clip. Call it synchronously from the tap handler. */
export function playClip(url: string, opts: PlayOptions = {}): void {
  const el = (element ??= new Audio());
  el.pause();
  el.src = url;
  el.preservesPitch = true;
  el.playbackRate = opts.slow ? 0.75 : 1;
  el.onplaying = () => opts.onStart?.();
  const played = el.play();
  played?.catch((e: unknown) => {
    // A newer clip interrupted this one: not a failure.
    if (e instanceof Error && e.name === 'AbortError') return;
    opts.onFail?.(e);
  });
}

export function stopClip(): void {
  element?.pause();
}

/** Downloads clips ahead (e.g. for a lesson), so they play instantly and offline. */
export function prefetchClips(texts: string[], voice: NeuralVoice): void {
  const urls = new Set(texts.map((t) => clipFor(t, voice)).filter((u): u is string => !!u));
  for (const url of urls) fetch(url).catch(() => {});
}
