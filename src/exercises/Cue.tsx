import { useState } from 'react';
import { written } from '../content/names.ts';
import type { PracticeItem } from '../content/practice.ts';
import { useGloss } from '../ui/GlossText.tsx';
import { GlossText } from '../ui/GlossText.tsx';
import { Icon } from '../ui/Icon.tsx';
import { ChatLine } from './ChatLine.tsx';
import { Prompt } from './Prompt.tsx';

/** What to say in Serbian, when it is not a sentence to translate: a situation, an answer to give, a change to make. */
export function Cue({ cue }: { cue: PracticeItem }) {
  return (
    <>
      {cue.kind === 'ask' && <ChatLine speaker={cue.speaker!} text={cue.line!} translation={cue.lineEn} />}
      {cue.kind === 'change' && <Prompt text={cue.line!} lang="sr" color="teal" />}
      <p className="cue-task">
        {cue.kind === 'ask' && <span>You:</span>}
        {cue.kind === 'change' && <Icon name="review" size={20} />}
        <GlossText text={cue.task!} lang="en" />
      </p>
    </>
  );
}

/** The words the answer needs, in their dictionary form. Looking counts as help. */
export function CueHint({ words }: { words: string[] }) {
  const [open, setOpen] = useState(false);
  const { closed, onHelp } = useGloss();
  if (closed || !words.length) return null;
  return (
    <div className="hint-row">
      <button
        className="link-btn"
        onClick={() => {
          setOpen(!open);
          words.forEach((w) => onHelp?.(w));
        }}
      >
        <Icon name="bulb" size={20} /> {open ? <span lang="sr-Latn">{words.map(written).join(' · ')}</span> : 'Hint'}
      </button>
    </div>
  );
}
