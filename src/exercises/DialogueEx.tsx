import { useEffect, useState } from 'react';
import { isRecorded, speakAuto } from '../audio/voices.ts';
import { shuffle } from '../engine/random.ts';
import { answerTiles } from '../engine/challenge.ts';
import { useCourse } from '../ui/CourseContext.tsx';
import { GlossText } from '../ui/GlossText.tsx';
import { ChatLine } from './ChatLine.tsx';
import { Options } from './Options.tsx';
import { TileBank } from './TileBank.tsx';
import type { ExerciseProps } from './types.ts';

/** Someone speaks; the learner picks the reply, or builds it from tiles. */
export function DialogueEx({ ex, checked, onAnswer }: ExerciseProps<'dialogue'>) {
  const [reply, setReply] = useState<string | null>(null);
  const course = useCourse();
  const [tiles] = useState(() => (ex.buildWith ? shuffle([...answerTiles(course, ex.options[ex.correct], 'sr'), ...ex.buildWith]) : []));
  // A made-up wrong reply has no recording: another voice, or silence, would give it away.
  // Then the options stay silent and the right one is heard after checking.
  const right = ex.options[ex.correct];
  const speak = ex.options.every(isRecorded);
  useEffect(() => {
    if (checked && !speak) speakAuto(right);
  }, [checked, speak, right]);
  const answer = (a: string | null) => {
    setReply(a);
    onAnswer(a);
  };

  return (
    <div className="dialogue">
      <ChatLine speaker={ex.speaker} text={ex.line} translation={ex.translation} />
      <div className="chat-row me">
        <div className={`bubble mine${reply === null ? ' empty' : ''}`} lang="sr-Latn">
          {reply === null ? '…' : <GlossText text={reply} highlight={checked} />}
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
          speak={speak}
        />
      )}
    </div>
  );
}
