import { useState } from 'react';
import { tileWords } from '../content/texts.ts';
import { shuffle } from '../engine/random.ts';
import { Prompt } from './Prompt.tsx';
import { TileBank } from './TileBank.tsx';
import type { ExerciseProps } from './types.ts';

export function TilesEx({ ex, checked, onAnswer }: ExerciseProps<'tiles'>) {
  const [tiles] = useState(() => shuffle([...tileWords(ex.accepted[0]), ...ex.distractors]));
  const toSr = ex.direction === 'to-sr';
  return (
    <div className="tiles-ex">
      <Prompt text={ex.prompt} lang={toSr ? 'en' : 'sr'} color="orange" />
      <TileBank tiles={tiles} lang={toSr ? 'sr' : 'en'} checked={checked} onChange={onAnswer} />
    </div>
  );
}
