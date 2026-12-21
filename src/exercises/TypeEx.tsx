import { Prompt } from './Prompt.tsx';
import { TextAnswer } from './TextAnswer.tsx';
import type { ExerciseProps } from './types.ts';

export function TypeEx({ ex, checked, onAnswer, onSubmit }: ExerciseProps<'type'>) {
  const toSr = ex.direction === 'to-sr';
  return (
    <div className="type-ex">
      <Prompt text={ex.prompt} lang={toSr ? 'en' : 'sr'} color="teal" />
      <TextAnswer
        lang={toSr ? 'sr' : 'en'}
        placeholder={toSr ? 'Type in Serbian' : 'Type in English'}
        checked={checked}
        onChange={onAnswer}
        onSubmit={onSubmit}
      />
    </div>
  );
}
