import { useState } from 'react';
import { Avatar } from '../ui/Avatar.tsx';
import { sfx } from '../audio/sfx.ts';
import { GlossText, useGloss } from '../ui/GlossText.tsx';
import { glossKey } from '../engine/gloss.ts';

interface Props {
  prompt: string;
  tiles: string[];
  checked: boolean;
  onChange: (answer: string | null) => void;
}

/** Build a sentence by tapping tiles; tap a placed tile to send it back. */
export function WordTiles({ prompt, tiles, checked, onChange }: Props) {
  const [picked, setPicked] = useState<number[]>([]);
  const { isNew } = useGloss();
  const tileClass = (t: string) => `tile${isNew(glossKey(t)) ? ' is-new' : ''}`;

  const update = (next: number[]) => {
    setPicked(next);
    onChange(next.length ? next.map((i) => tiles[i]).join(' ') : null);
    sfx.tap();
  };

  return (
    <div className="tiles-ex">
      <div className="chat-row them">
        <div className="chat-who">
          <Avatar color="orange" />
        </div>
        <div className="bubble">
          <GlossText text={prompt} lang="en" />
        </div>
      </div>

      <div className="answer-lines" lang="sr-Latn">
        {picked.map((i) => (
          <button key={i} className={`${tileClass(tiles[i])} placed`} disabled={checked} onClick={() => update(picked.filter((p) => p !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>

      <div className="tile-bank" lang="sr-Latn">
        {tiles.map((t, i) => (
          <span key={i} className="tile-slot">
            {picked.includes(i) ? (
              <span className="tile ghost">{t}</span>
            ) : (
              <button className={tileClass(t)} disabled={checked} onClick={() => update([...picked, i])}>
                {t}
              </button>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
