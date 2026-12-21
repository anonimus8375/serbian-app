import { useEffect } from 'react';
import { speakAuto } from '../audio/voices.ts';
import { Options } from './Options.tsx';
import { SpeakButton } from './SpeakButton.tsx';
import { TextAnswer } from './TextAnswer.tsx';
import type { ExerciseProps } from './types.ts';

/** Hear it, then type it or pick it. */
export function ListenEx({ ex, checked, onAnswer, onSubmit }: ExerciseProps<'listen'>) {
  useEffect(() => speakAuto(ex.text), [ex.text]);
  return (
    <div className="listen-ex">
      <div className="listen-buttons">
        <SpeakButton text={ex.text} big />
        <SpeakButton text={ex.text} big slow />
      </div>
      {ex.answer === 'type' ? (
        <TextAnswer lang="sr" placeholder="Type what you hear" checked={checked} onChange={onAnswer} onSubmit={onSubmit} rows={2} />
      ) : (
        <Options
          options={ex.options ?? [ex.text]}
          lang="sr"
          right={[(ex.options ?? [ex.text]).indexOf(ex.text)]}
          checked={checked}
          onAnswer={onAnswer}
          speak={false}
        />
      )}
    </div>
  );
}
