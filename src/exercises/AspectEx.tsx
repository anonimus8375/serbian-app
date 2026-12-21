import { useState } from 'react';
import { GapSentence } from './GapSentence.tsx';
import { Options } from './Options.tsx';
import type { ExerciseProps } from './types.ts';

/** Pick the imperfective or the perfective verb for the context. */
export function AspectEx({ ex, checked, onAnswer }: ExerciseProps<'aspect'>) {
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <div className="fill-ex">
      <GapSentence text={ex.text} answer={answer} />
      <p className="muted gap-translation">{ex.translation}</p>
      <div className="aspect-labels">
        <span>imperfective</span>
        <span>perfective</span>
      </div>
      <div className="aspect-options">
        <Options
          options={ex.options}
          lang="sr"
          right={[ex.correct]}
          checked={checked}
          speak={false}
          onAnswer={(a) => {
            setAnswer(a);
            onAnswer(a);
          }}
        />
      </div>
    </div>
  );
}
