import { useRef, useState } from 'react';
import { sfx } from '../audio/sfx.ts';
import { glossKey } from '../engine/gloss.ts';
import { useGloss } from '../ui/GlossText.tsx';
import { useGlide } from '../ui/useGlide.ts';

interface Props {
  tiles: string[];
  lang: 'sr' | 'en';
  checked: boolean;
  onChange: (answer: string | null) => void;
}

/** Answer line plus a bank of word tiles: tap to place, tap a placed tile to send it back. */
export function TileBank({ tiles, lang, checked, onChange }: Props) {
  const [picked, setPicked] = useState<number[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const willMove = useGlide(box);
  const { isNew } = useGloss();
  // Only once answered: before, a highlighted tile would be one that belongs in the sentence.
  const tileClass = (t: string, i: number) => `tile${checked && lang === 'sr' && isNew(glossKey(t), `tile ${i}`) ? ' is-new' : ''}`;
  const langAttr = lang === 'sr' ? 'sr-Latn' : 'en';

  const update = (next: number[]) => {
    willMove();
    setPicked(next);
    onChange(next.length ? next.map((i) => tiles[i]).join(' ') : null);
    sfx.tap();
  };

  return (
    <div ref={box}>
      <div className="answer-lines" lang={langAttr}>
        {picked.map((i) => (
          <button key={i} data-glide={i} className={`${tileClass(tiles[i], i)} placed`} disabled={checked} onClick={() => update(picked.filter((p) => p !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div className="tile-bank" lang={langAttr}>
        {tiles.map((t, i) => (
          <span key={i} className="tile-slot">
            {picked.includes(i) ? (
              <span className="tile ghost">{t}</span>
            ) : (
              <button data-glide={i} className={tileClass(t, i)} disabled={checked} onClick={() => update([...picked, i])}>
                {t}
              </button>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
