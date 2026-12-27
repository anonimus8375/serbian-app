import { useState } from 'react';
import { sfx } from '../audio/sfx.ts';
import { hasCyrillic } from '../engine/cyrillic.ts';
import { glossKey } from '../engine/gloss.ts';
import { shuffle } from '../engine/random.ts';
import { useGloss } from '../ui/GlossText.tsx';
import { say } from './SpeakButton.tsx';
import type { ExerciseProps } from './types.ts';

/** Tap a Serbian word and its English meaning. Right pairs disappear; mistakes count. */
export function MatchEx({ ex, onComplete }: ExerciseProps<'match'>) {
  const [left] = useState(() => shuffle(ex.pairs.map(([sr], i) => ({ text: sr, pair: i }))));
  const [right] = useState(() => shuffle(ex.pairs.map(([, en], i) => ({ text: en, pair: i }))));
  const [sel, setSel] = useState<{ side: 'l' | 'r'; pair: number; index: number } | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  /** The Serbian words paired wrong at least once. */
  const [missed, setMissed] = useState<string[]>([]);
  const { isNew } = useGloss();
  const cyrillic = ex.pairs.some(([sr]) => hasCyrillic(sr));

  const tap = (side: 'l' | 'r', pair: number, index: number, text: string) => {
    if (matched.has(pair)) return;
    // Hearing a Cyrillic word would give the answer away.
    if (side === 'l' && !cyrillic) say(text);
    if (!sel || sel.side === side) {
      setSel({ side, pair, index });
      return;
    }
    if (sel.pair === pair) {
      const next = new Set(matched).add(pair);
      setMatched(next);
      setSel(null);
      sfx.correct();
      if (next.size === ex.pairs.length) onComplete(missed.length === 0, missed);
    } else {
      const word = ex.pairs[side === 'l' ? pair : sel.pair][0];
      setMissed((m) => (m.includes(word) ? m : [...m, word]));
      setWrong(`${sel.side}${sel.index} ${side}${index}`);
      setSel(null);
      sfx.wrong();
      setTimeout(() => setWrong(null), 500);
    }
  };

  const cls = (side: 'l' | 'r', pair: number, index: number) => {
    if (matched.has(pair)) return 'match-item done';
    if (wrong?.split(' ').includes(`${side}${index}`)) return 'match-item wrong';
    if (sel?.side === side && sel.index === index) return 'match-item selected';
    return side === 'l' && isNew(glossKey(left[index].text), left[index].text) ? 'match-item is-new' : 'match-item';
  };

  return (
    <div className="match-ex">
      <div className={cyrillic ? 'match-col cyr' : 'match-col'} lang={cyrillic ? 'sr-Cyrl' : 'sr-Latn'}>
        {left.map((l, i) => (
          <button key={i} className={cls('l', l.pair, i)} disabled={matched.has(l.pair)} onClick={() => tap('l', l.pair, i, l.text)}>
            {l.text}
          </button>
        ))}
      </div>
      <div className="match-col" lang="en">
        {right.map((r, i) => (
          <button key={i} className={cls('r', r.pair, i)} disabled={matched.has(r.pair)} onClick={() => tap('r', r.pair, i, r.text)}>
            {r.text}
          </button>
        ))}
      </div>
    </div>
  );
}
