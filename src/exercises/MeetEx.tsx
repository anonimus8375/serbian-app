import { useEffect } from 'react';
import { speakAuto } from '../audio/voices.ts';
import { glossKey } from '../engine/gloss.ts';
import { useGloss } from '../ui/GlossText.tsx';
import { Icon } from '../ui/Icon.tsx';
import { say } from './SpeakButton.tsx';
import type { ExerciseProps } from './types.ts';

/** A few new words with their meaning, before the sentence that uses them. Nothing to answer.
 *  In yellow only the first time: a lesson begun again shows the card plain. */
export function MeetEx({ ex, onComplete }: ExerciseProps<'match'>) {
  const { isNew } = useGloss();
  useEffect(() => onComplete(true), [onComplete]);
  useEffect(() => speakAuto(ex.pairs[0][0]), [ex]);
  return (
    <ul className="meet">
      {ex.pairs.map(([sr, en], i) => (
        <li key={sr} style={{ animationDelay: `${i * 70}ms` }}>
          <button className={isNew(glossKey(sr), 'card', true) ? 'new-word is-new' : 'new-word'} onClick={() => say(sr)}>
            <Icon name="speaker" size={26} />
            <span>
              <strong lang="sr-Latn">{sr}</strong>
              <span>{en}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
