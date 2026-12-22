import { hasCyrillic } from '../engine/cyrillic.ts';
import { CyrillicSign } from '../ui/CyrillicSign.tsx';
import { Prompt } from './Prompt.tsx';
import { TextAnswer } from './TextAnswer.tsx';
import type { ExerciseProps } from './types.ts';

export function TypeEx({ ex, checked, onAnswer, onSubmit }: ExerciseProps<'type'>) {
  const toSr = ex.direction === 'to-sr';
  const cyrillic = hasCyrillic(ex.prompt);
  return (
    <div className="type-ex">
      {cyrillic ? <CyrillicSign text={ex.prompt} /> : <Prompt text={ex.prompt} lang={toSr ? 'en' : 'sr'} color="teal" />}
      <TextAnswer
        lang={toSr ? 'sr' : 'en'}
        placeholder={cyrillic ? 'Type in Latin letters' : toSr ? 'Type in Serbian' : 'Type in English'}
        checked={checked}
        onChange={onAnswer}
        onSubmit={onSubmit}
      />
    </div>
  );
}
