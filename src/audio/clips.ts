// Pre-recorded clips (natural neural voices). public/audio/index.json maps each phrase to a file; see scripts/make-audio.ts.
//
// iOS: the clip must start inside the tap, so the lookup is synchronous (the index
// is loaded at start-up) and one audio element is reused, which keeps it unlocked
// for later automatic playback.

import { clipKey, type NeuralVoice } from './clipKey.ts';

export type { NeuralVoice };

/** Which recorded voices a phrase has: "n" Nicholas, "s" Sophie. */
const LETTER: Record<NeuralVoice, string> = { nicholas: 'n', sophie: 's' };

interface ClipIndex {
  version: 2;
  voices: NeuralVoice[];
  /** Phrase → [file hash, voices recorded ("n", "s" or "ns")]. */
  items: Record<string, [string, string]>;
}

/** Speed of the snail button. */
export const SLOW = 0.75;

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

/** The recordings are there. */
export const hasClips = (): boolean => !!index;

/**
 * The recorded clip for this text. Sophie has read everything; Nicholas only some
 * lines of the longer texts, and where he has not she reads.
 */
export function clipIdOf(text: string, voice: NeuralVoice = 'sophie'): { hash: string; voice: NeuralVoice } | undefined {
  if (!index) return undefined;
  const key = clipKey(text);
  // A tapped word keeps its capital ("Kako"); glossary words are stored lowercase.
  const item = index.items[key] ?? index.items[key.toLowerCase()];
  if (!item) return undefined;
  const [hash, voices] = item;
  return { hash, voice: voices.includes(LETTER[voice]) ? voice : 'sophie' };
}

/** Its URL. */
export function clipFor(text: string, voice?: NeuralVoice): string | undefined {
  const clip = clipIdOf(text, voice);
  return clip && `${base()}audio/${clip.voice}/${clip.hash}.mp3`;
}

export interface PlayOptions {
  /** 1 = as recorded. */
  speed?: number;
  /** Only a part of the clip, in seconds: one sentence of a longer line. */
  from?: number;
  to?: number;
  onStart?: () => void;
  onFail?: (error: unknown) => void;
  /** Played to the end, or to the end of the part. */
  onEnd?: () => void;
  /** Another clip took over, or everything was stopped. */
  onCut?: () => void;
}

let playing: PlayOptions | undefined;
/** Watches for the end of a part. */
let watch: ReturnType<typeof setInterval> | undefined;

/** Tells the clip in progress that it is over: another one starts. */
function cut(): void {
  const before = playing;
  playing = undefined;
  clearInterval(watch);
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
  // Safari goes back to the default when the sound starts.
  el.defaultPlaybackRate = el.playbackRate = opts.speed ?? 1;
  el.onloadedmetadata = () => {
    if (playing === opts && opts.from) el.currentTime = opts.from;
  };
  el.onplaying = () => {
    keep(url);
    opts.onStart?.();
  };
  const end = () => {
    if (playing !== opts) return;
    playing = undefined;
    clearInterval(watch);
    opts.onEnd?.();
  };
  el.onended = end;
  const { to } = opts;
  if (to !== undefined && Number.isFinite(to))
    watch = setInterval(() => {
      if (playing !== opts || el.currentTime < to) return;
      el.pause();
      end();
    }, 30);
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

/** Changes the speed of the clip in progress, unless it was asked for slowly. */
export function setClipSpeed(speed: number): void {
  if (playing && element && playing.speed !== SLOW) element.defaultPlaybackRate = element.playbackRate = speed;
}

/** Where the clip in progress is, in seconds. */
export const clipTime = (): number | undefined => (playing && element ? element.currentTime : undefined);

/** Clips already asked for whole since the app started. */
const kept = new Set<string>();

/** Asks for the whole file, so that it is cached: Safari plays a clip in pieces, and pieces are not. */
function keep(url: string): void {
  if (kept.has(url)) return;
  kept.add(url);
  fetch(url).catch(() => kept.delete(url));
}

/** Downloads clips ahead (e.g. for a lesson), so they play instantly and offline. */
export function prefetchClips(texts: string[], voice?: NeuralVoice): void {
  for (const t of texts) {
    const url = clipFor(t, voice);
    if (url) keep(url);
  }
}

/** How many clips this device holds for offline use (the cache named in vite.config.ts). */
export async function clipsKept(): Promise<number> {
  if (typeof caches === 'undefined' || !(await caches.has('audio-clips'))) return 0;
  return (await (await caches.open('audio-clips')).keys()).length;
}
