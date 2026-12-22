import { useState } from 'react';
import { answerTiles } from '../engine/challenge.ts';
import { shuffle } from '../engine/random.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { Prompt } from './Prompt.tsx';
import { TileBank } from './TileBank.tsx';
import type { ExerciseProps } from './types.ts';

export function TilesEx({ ex, checked, onAnswer }: ExerciseProps<'tiles'>) {
  const course = useCourse();
  const [tiles] = useState(() => shuffle([...answerTiles(course, ex.accepted[0], ex.direction === 'to-sr' ? 'sr' : 'en'), ...ex.distractors]));
  const toSr = ex.direction === 'to-sr';
  return (
    <div className="tiles-ex">
      <Prompt text={ex.prompt} lang={toSr ? 'en' : 'sr'} color="orange" />
      <TileBank tiles={tiles} lang={toSr ? 'sr' : 'en'} checked={checked} onChange={onAnswer} />
    </div>
  );
}
