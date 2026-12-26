import { useState } from 'react';
import { useGloss } from '../ui/GlossText.tsx';
import { Icon } from '../ui/Icon.tsx';
import { GapSentence } from './GapSentence.tsx';
import { Options } from './Options.tsx';
import { TextAnswer } from './TextAnswer.tsx';
import type { ExerciseProps } from './types.ts';

interface Props extends ExerciseProps<'fill'> {
  /** Opens the grammar card this exercise practises. */
  onShowGrammar?: () => void;
}

/** Fill the gap: an ending, a word or a verb form. */
export function FillEx({ ex, checked, onAnswer, onSubmit, onHint, onShowGrammar }: Props) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const { closed } = useGloss();
  const set = (a: string | null) => {
    setAnswer(a);
    onAnswer(a);
  };
  return (
    <div className="fill-ex">
      <GapSentence text={ex.text} answer={answer} />
      <p className="muted gap-translation">{ex.translation}</p>
      {ex.options ? (
        <Options options={ex.options} lang="sr" right={[ex.options.indexOf(ex.accepted[0])]} checked={checked} onAnswer={set} speak={false} />
      ) : (
        <TextAnswer lang="sr" placeholder="Type the missing part" checked={checked} onChange={set} onSubmit={onSubmit} rows={1} />
      )}
      {(ex.hint || onShowGrammar) && !checked && !closed && (
        <div className="hint-row">
          {ex.hint && (
            <button className="link-btn" onClick={() => {
                setHint(!hint);
                onHint?.();
              }}>
              <Icon name="bulb" size={20} /> {hint ? ex.hint : 'Hint'}
            </button>
          )}
          {onShowGrammar && (
            <button className="link-btn" onClick={() => {
                onHint?.();
                onShowGrammar();
              }}>
              <Icon name="book" size={20} /> Grammar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
