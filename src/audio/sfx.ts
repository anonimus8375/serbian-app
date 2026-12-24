// Short synthesized sound effects (Web Audio): no audio files, works offline.
import { getSettings } from '../settings.ts';

let ctx: AudioContext | undefined;

function audio(): AudioContext | undefined {
  if (typeof AudioContext === 'undefined') return undefined;
  ctx ??= new AudioContext();
  // iPhones also have "interrupted", after a call or when the app was in the background.
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

function play(notes: [freq: number, at: number, dur: number][], type: OscillatorType, volume: number) {
  if (!getSettings().sound) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.01;
  for (const [freq, at, dur] of notes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0 + at);
    gain.gain.linearRampToValueAtTime(volume, t0 + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0 + at);
    osc.stop(t0 + at + dur + 0.02);
  }
}

export const sfx = {
  correct: () =>
    play(
      [
        [783.99, 0, 0.18],
        [1174.66, 0.09, 0.32],
      ],
      'sine',
      0.22,
    ),
  wrong: () =>
    play(
      [
        [233.08, 0, 0.16],
        [196, 0.12, 0.28],
      ],
      'triangle',
      0.2,
    ),
  complete: () =>
    play(
      [
        [523.25, 0, 0.2],
        [659.25, 0.12, 0.2],
        [783.99, 0.24, 0.2],
        [1046.5, 0.36, 0.5],
      ],
      'sine',
      0.2,
    ),
  tap: () => play([[660, 0, 0.05]], 'sine', 0.06),
};
