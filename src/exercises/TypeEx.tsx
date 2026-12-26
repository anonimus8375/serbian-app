import { useEffect } from 'react';
import { speakAuto } from '../audio/voices.ts';
import type { PracticeItem } from '../content/practice.ts';
import { hasCyrillic } from '../engine/cyrillic.ts';
import { CyrillicSign } from '../ui/CyrillicSign.tsx';
import { Cue, CueHint } from './Cue.tsx';
import { Prompt } from './Prompt.tsx';
import { TextAnswer } from './TextAnswer.tsx';
import type { ExerciseProps } from './types.ts';

interface Props extends ExerciseProps<'type'> {
  /** A situation, a question or a sentence to change, in place of a sentence to translate. */
  cue?: PracticeItem;
}

export function TypeEx({ ex, checked, onAnswer, onSubmit, cue }: Props) {
  const toSr = ex.direction === 'to-sr';
  const cyrillic = hasCyrillic(ex.prompt);
  // What was written is then heard, said well.
  const answer = toSr ? ex.accepted[0] : undefined;
  useEffect(() => {
    if (checked && answer) speakAuto(answer);
  }, [checked, answer]);
  return (
    <div className="type-ex">
      {cyrillic ? <CyrillicSign text={ex.prompt} /> : cue && cue.kind !== 'reuse' ? <Cue cue={cue} /> : <Prompt text={ex.prompt} lang={toSr ? 'en' : 'sr'} color="teal" />}
      <TextAnswer
        lang={toSr ? 'sr' : 'en'}
        placeholder={cyrillic ? 'Type in Latin letters' : toSr ? 'Type in Serbian' : 'Type in English'}
        checked={checked}
        onChange={onAnswer}
        onSubmit={onSubmit}
      />
      {cue && !checked && <CueHint words={cue.words} />}
    </div>
  );
}
