import { useState } from 'react';
import { setClipSpeed } from '../audio/clips.ts';
import { getSettings, saveSettings, SPEEDS, type Speed } from '../settings.ts';
import { Icon } from '../ui/Icon.tsx';

export const speedLabel = (s: Speed) => `${s}×`;

/** Sets the speed of every recording, at once for the one that is playing. */
export function useSpeed(): [Speed, (s: Speed) => void] {
  const [speed, setSpeed] = useState(() => getSettings().speed);
  return [
    speed,
    (s) => {
      saveSettings({ speed: s });
      setClipSpeed(s);
      setSpeed(s);
    },
  ];
}

/** One small button: each tap goes to the next speed. */
export function SpeedButton() {
  const [speed, setSpeed] = useSpeed();
  const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  return (
    <button className="speed-btn" aria-label={`Speed ${speedLabel(speed)}, change to ${speedLabel(next)}`} aria-pressed={speed !== 1} onClick={() => setSpeed(next)}>
      <Icon name="clock" size={20} /> {speedLabel(speed)}
    </button>
  );
}

/** All the speeds side by side, for the settings. */
export function SpeedChoice() {
  const [speed, setSpeed] = useSpeed();
  return (
    <div className="segmented" role="group" aria-label="Playback speed">
      {SPEEDS.map((s) => (
        <button key={s} aria-pressed={s === speed} onClick={() => setSpeed(s)}>
          {speedLabel(s)}
        </button>
      ))}
    </div>
  );
}
