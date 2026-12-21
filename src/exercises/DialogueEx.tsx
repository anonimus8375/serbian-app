import { useState } from 'react';
import { shuffle } from '../engine/random.ts';
import { tileWords } from '../content/texts.ts';
import { GlossText } from '../ui/GlossText.tsx';
import { ChatLine } from './ChatLine.tsx';
import { Options } from './Options.tsx';
import { TileBank } from './TileBank.tsx';
import type { ExerciseProps } from './types.ts';

/** Someone speaks; the learner picks the reply, or builds it from tiles. */
export function DialogueEx({ ex, checked, onAnswer }: ExerciseProps<'dialogue'>) {
  const [reply, setReply] = useState<string | null>(null);
  const [tiles] = useState(() => (ex.buildWith ? shuffle([...tileWords(ex.options[ex.correct]), ...ex.buildWith]) : []));
  const answer = (a: string | null) => {
    setReply(a);
    onAnswer(a);
  };

  return (
    <div className="dialogue">
      <ChatLine speaker={ex.speaker} text={ex.line} translation={ex.translation} />
      <div className="chat-row me">
        <div className={`bubble mine${reply === null ? ' empty' : ''}`} lang="sr-Latn">
          {reply === null ? '…' : <GlossText text={reply} />}
        </div>
      </div>
      {ex.buildWith ? (
        <TileBank tiles={tiles} lang="sr" checked={checked} onChange={answer} />
      ) : (
        <Options
          options={ex.options}
          lang="sr"
          right={[ex.correct, ...(ex.alsoCorrect ?? [])]}
          checked={checked}
          onAnswer={answer}
        />
      )}
    </div>
  );
}
